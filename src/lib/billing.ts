import "server-only";
import { nanoid, customAlphabet } from "nanoid";
import { UPIPay, generateUPIQR, buildIntentLinks } from "upipay";
import { sb, adminDb, now } from "./db";
import { PLAN } from "./plan";
import type { User } from "./auth";

export type PaymentRow = {
  id: string; user_id: string; order_id: string; amount_paise: number; method: string;
  utr: string | null; status: "created" | "pending_review" | "success" | "rejected" | "failed";
  provider_txn: string | null; created_at: number; updated_at: number;
};

const orderSuffix = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 8);

/**
 * Payment mode, picked from environment variables:
 *  - "phonepe" / "paytm": automatic confirmation through the free PSP merchant APIs (upipay client).
 *    Needs SUPABASE_SERVICE_ROLE_KEY too, because the provider's webhook has no logged-in user.
 *  - "upi-qr": zero-setup UPI QR to your own UPI ID; the customer submits the UTR and an admin confirms it
 */
export function paymentMode(): "phonepe" | "paytm" | "upi-qr" {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return "upi-qr";
  if (process.env.PHONEPE_MERCHANT_ID && process.env.PHONEPE_SALT_KEY) return "phonepe";
  if (process.env.PAYTM_MERCHANT_ID && process.env.PAYTM_MERCHANT_KEY) return "paytm";
  return "upi-qr";
}

export const upiConfigured = () => Boolean(process.env.UPI_VPA);

function pspClient() {
  const mode = paymentMode();
  const environment = (process.env.PAYMENT_ENV as "sandbox" | "production") || "sandbox";
  if (mode === "phonepe") {
    return new UPIPay({
      provider: "phonepe", environment,
      credentials: { merchantId: process.env.PHONEPE_MERCHANT_ID!, saltKey: process.env.PHONEPE_SALT_KEY!, saltIndex: process.env.PHONEPE_SALT_INDEX || "1" },
    });
  }
  if (mode === "paytm") {
    return new UPIPay({
      provider: "paytm", environment,
      credentials: { merchantId: process.env.PAYTM_MERCHANT_ID!, merchantKey: process.env.PAYTM_MERCHANT_KEY! },
    });
  }
  return null;
}

export function appUrl() {
  return (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
}

async function newPayment(userId: string, method: string): Promise<PaymentRow> {
  const t = now();
  const row: PaymentRow = {
    id: nanoid(), user_id: userId, order_id: `PL-${new Date(t).toISOString().slice(0, 10).replace(/-/g, "")}-${orderSuffix()}`,
    amount_paise: PLAN.pricePaise, method, utr: null, status: "created", provider_txn: null, created_at: t, updated_at: t,
  };
  const { error } = await (await sb()).from("payments").insert(row);
  if (error) throw new Error(error.message);
  return row;
}

export async function startCheckout(user: User) {
  const mode = paymentMode();
  if (mode === "upi-qr") {
    // Reuse an unpaid QR order from the last hour rather than piling up rows.
    const { data: existing } = await (await sb()).from("payments").select("*")
      .eq("user_id", user.id).eq("method", "upi-qr").eq("status", "created").gt("created_at", now() - 3600_000)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    let p = existing as PaymentRow | null;
    // Each open order carries a unique amount (₹349.01–349.99) so an incoming bank credit can be matched to exactly one customer.
    if (!p || p.amount_paise === PLAN.pricePaise) {
      const id = nanoid();
      const orderId = `PL-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${orderSuffix()}`;
      const { data: amount, error } = await (await sb()).rpc("create_upi_order", { p_id: id, p_order: orderId });
      if (error) throw new Error(error.message);
      p = { id, user_id: user.id, order_id: orderId, amount_paise: amount as number, method: "upi-qr", utr: null, status: "created", provider_txn: null, created_at: now(), updated_at: now() };
    }
    const qr = await generateUPIQR({
      vpa: process.env.UPI_VPA || "yourname@upi",
      name: process.env.UPI_PAYEE_NAME || "PropLink",
      amount: p.amount_paise / 100,
      orderId: p.order_id,
      note: `${PLAN.name} ${p.order_id}`,
      mode: "fixed",
    });
    return { mode, orderId: p.order_id, amountPaise: p.amount_paise, qrImage: qr.qrImage, upiUri: qr.upiUri, links: buildIntentLinks(qr.upiUri), configured: upiConfigured() } as const;
  }
  const client = pspClient()!;
  const p = await newPayment(user.id, mode);
  const phone = (user.phone || "").replace(/\D/g, "").slice(-10) || "9999999999";
  const res = await client.createPayment({
    amount: PLAN.pricePaise,
    orderId: p.order_id,
    customerPhone: phone,
    callbackUrl: `${appUrl()}/api/billing/webhook`,
    redirectUrl: `${appUrl()}/api/billing/return?order=${encodeURIComponent(p.order_id)}`,
    idempotencyKey: p.id,
  });
  return { mode, orderId: p.order_id, paymentUrl: res.paymentUrl } as const;
}

export async function submitUtr(_userId: string, orderId: string, utr: string) {
  const clean = utr.replace(/\s/g, "");
  if (!/^\d{12}$/.test(clean)) throw new Error("The UTR / reference number is the 12-digit number shown in your UPI app after paying.");
  const { error } = await (await sb()).rpc("submit_utr", { p_order: orderId, p_utr: clean });
  if (error) throw new Error(error.message);
}

/** Marks a payment successful and extends the subscription by 30 days. Idempotent. Server-to-server only. */
async function activatePayment(paymentId: string, providerTxn?: string) {
  const { data, error } = await adminDb().rpc("activate_payment", { p_id: paymentId, p_txn: providerTxn ?? null });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

/** Admin approves or rejects a UPI payment (enforced in the database: admins only). */
export async function reviewPayment(paymentId: string, action: "approve" | "reject") {
  const { error } = await (await sb()).rpc("admin_review_payment", { p_id: paymentId, p_action: action });
  if (error) throw new Error(error.message);
}

export async function confirmWithProvider(orderId: string) {
  const client = pspClient();
  if (!client) return "PENDING";
  const admin = adminDb();
  const { data } = await admin.from("payments").select("*").eq("order_id", orderId).maybeSingle();
  const p = data as PaymentRow | null;
  if (!p) return "FAILED";
  if (p.status === "success") return "SUCCESS";
  const st = await client.checkStatus(orderId, { expectedAmount: p.amount_paise });
  if (st.status === "SUCCESS") await activatePayment(p.id, st.transactionId);
  else if (st.status === "FAILED") await admin.from("payments").update({ status: "failed", updated_at: now() }).eq("id", p.id);
  return st.status;
}

export async function handleWebhook(raw: string, signature: string) {
  const client = pspClient();
  if (!client) return { ok: false };
  const ev = client.verifyWebhook(raw, signature);
  if (!ev.verified) return { ok: false };
  const { data } = await adminDb().from("payments").select("*").eq("order_id", ev.orderId).maybeSingle();
  const p = data as PaymentRow | null;
  if (!p) return { ok: true };
  if (ev.status === "SUCCESS" && ev.amount === p.amount_paise) await activatePayment(p.id, ev.transactionId);
  return { ok: true };
}

export async function paymentsForUser(userId: string) {
  const { data } = await (await sb()).from("payments").select("*").eq("user_id", userId).neq("status", "created").order("created_at", { ascending: false });
  return (data || []) as PaymentRow[];
}

export type AdminPaymentRow = PaymentRow & { user_name: string; user_email: string; user_phone: string | null };

export async function pendingPayments(): Promise<AdminPaymentRow[]> {
  const { data } = await (await sb()).from("payments").select("*, profiles(name, email, phone)")
    .in("status", ["pending_review", "success", "rejected"]).order("updated_at", { ascending: false }).limit(200);
  const rows = (data || []).map((r) => {
    const { profiles, ...p } = r as PaymentRow & { profiles: { name: string; email: string; phone: string | null } | null };
    return { ...p, user_name: profiles?.name ?? "", user_email: profiles?.email ?? "", user_phone: profiles?.phone ?? null };
  });
  return rows.sort((a, b) => Number(b.status === "pending_review") - Number(a.status === "pending_review"));
}

export async function adminStats() {
  const { data } = await (await sb()).rpc("admin_stats");
  return (data || { users: 0, listings: 0, paying: 0, revenue: 0 }) as { users: number; listings: number; paying: number; revenue: number };
}

/** Status of one of the caller's own orders (RLS hides everyone else's). Used by the checkout screen to detect payment. */
export async function orderStatus(orderId: string) {
  const { data } = await (await sb()).from("payments").select("status").eq("order_id", orderId).maybeSingle();
  return (data?.status as PaymentRow["status"] | undefined) ?? null;
}
