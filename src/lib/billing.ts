import "server-only";
import { nanoid, customAlphabet } from "nanoid";
import { UPIPay, generateUPIQR, buildIntentLinks } from "upipay";
import { db, now, DAY } from "./db";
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
 *  - "phonepe" / "paytm": automatic confirmation through the free PSP merchant APIs (upipay client)
 *  - "upi-qr": zero-setup UPI QR to your own UPI ID; the customer submits the UTR and an admin confirms it
 */
export function paymentMode(): "phonepe" | "paytm" | "upi-qr" {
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

function newPayment(userId: string, method: string): PaymentRow {
  const t = now();
  const row: PaymentRow = {
    id: nanoid(), user_id: userId, order_id: `PL-${new Date(t).toISOString().slice(0, 10).replace(/-/g, "")}-${orderSuffix()}`,
    amount_paise: PLAN.pricePaise, method, utr: null, status: "created", provider_txn: null, created_at: t, updated_at: t,
  };
  db().prepare(`INSERT INTO payments (id, user_id, order_id, amount_paise, method, utr, status, provider_txn, created_at, updated_at)
    VALUES (@id, @user_id, @order_id, @amount_paise, @method, @utr, @status, @provider_txn, @created_at, @updated_at)`).run(row);
  return row;
}

export async function startCheckout(user: User) {
  const mode = paymentMode();
  if (mode === "upi-qr") {
    // Reuse an unpaid QR order from the last hour rather than piling up rows.
    const existing = db().prepare("SELECT * FROM payments WHERE user_id = ? AND method = 'upi-qr' AND status = 'created' AND created_at > ? ORDER BY created_at DESC LIMIT 1")
      .get(user.id, now() - 3600_000) as PaymentRow | undefined;
    const p = existing || newPayment(user.id, "upi-qr");
    const qr = await generateUPIQR({
      vpa: process.env.UPI_VPA || "yourname@upi",
      name: process.env.UPI_PAYEE_NAME || "PropLink",
      amount: PLAN.priceRupees,
      orderId: p.order_id,
      note: `${PLAN.name} ${p.order_id}`,
      mode: "fixed",
    });
    return { mode, orderId: p.order_id, qrImage: qr.qrImage, upiUri: qr.upiUri, links: buildIntentLinks(qr.upiUri), configured: upiConfigured() } as const;
  }
  const client = pspClient()!;
  const p = newPayment(user.id, mode);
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

export function submitUtr(userId: string, orderId: string, utr: string) {
  const clean = utr.replace(/\s/g, "");
  if (!/^\d{12}$/.test(clean)) throw new Error("The UTR / reference number is the 12-digit number shown in your UPI app after paying.");
  const p = db().prepare("SELECT * FROM payments WHERE order_id = ? AND user_id = ?").get(orderId, userId) as PaymentRow | undefined;
  if (!p) throw new Error("Order not found. Please refresh and try again.");
  if (p.status !== "created") throw new Error("This payment was already submitted.");
  const dupe = db().prepare("SELECT 1 FROM payments WHERE utr = ?").get(clean);
  if (dupe) throw new Error("This UTR has already been used.");
  db().prepare("UPDATE payments SET utr = ?, status = 'pending_review', updated_at = ? WHERE id = ?").run(clean, now(), p.id);
}

/** Marks a payment successful and extends the subscription. Idempotent. */
export function activatePayment(paymentId: string, providerTxn?: string) {
  const tx = db().transaction(() => {
    const p = db().prepare("SELECT * FROM payments WHERE id = ?").get(paymentId) as PaymentRow | undefined;
    if (!p || p.status === "success") return false;
    const u = db().prepare("SELECT trial_ends_at, paid_until FROM users WHERE id = ?").get(p.user_id) as { trial_ends_at: number; paid_until: number };
    const base = Math.max(now(), u.paid_until, u.trial_ends_at);
    db().prepare("UPDATE users SET paid_until = ? WHERE id = ?").run(base + PLAN.periodDays * DAY, p.user_id);
    db().prepare("UPDATE payments SET status = 'success', provider_txn = COALESCE(?, provider_txn), updated_at = ? WHERE id = ?").run(providerTxn || null, now(), p.id);
    return true;
  });
  return tx();
}

export function rejectPayment(paymentId: string) {
  db().prepare("UPDATE payments SET status = 'rejected', updated_at = ? WHERE id = ? AND status = 'pending_review'").run(now(), paymentId);
}

export async function confirmWithProvider(orderId: string) {
  const client = pspClient();
  if (!client) return "PENDING";
  const p = db().prepare("SELECT * FROM payments WHERE order_id = ?").get(orderId) as PaymentRow | undefined;
  if (!p) return "FAILED";
  if (p.status === "success") return "SUCCESS";
  const st = await client.checkStatus(orderId, { expectedAmount: p.amount_paise });
  if (st.status === "SUCCESS") activatePayment(p.id, st.transactionId);
  else if (st.status === "FAILED") db().prepare("UPDATE payments SET status = 'failed', updated_at = ? WHERE id = ?").run(now(), p.id);
  return st.status;
}

export function handleWebhook(raw: string, signature: string) {
  const client = pspClient();
  if (!client) return { ok: false };
  const ev = client.verifyWebhook(raw, signature);
  if (!ev.verified) return { ok: false };
  const p = db().prepare("SELECT * FROM payments WHERE order_id = ?").get(ev.orderId) as PaymentRow | undefined;
  if (!p) return { ok: true };
  if (ev.status === "SUCCESS" && ev.amount === p.amount_paise) activatePayment(p.id, ev.transactionId);
  return { ok: true };
}

export function paymentsForUser(userId: string) {
  return db().prepare("SELECT * FROM payments WHERE user_id = ? AND status != 'created' ORDER BY created_at DESC").all(userId) as PaymentRow[];
}

export function pendingPayments() {
  return db().prepare(`SELECT p.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone FROM payments p JOIN users u ON u.id = p.user_id
    WHERE p.status IN ('pending_review', 'success', 'rejected') ORDER BY CASE p.status WHEN 'pending_review' THEN 0 ELSE 1 END, p.updated_at DESC LIMIT 200`).all() as (PaymentRow & { user_name: string; user_email: string; user_phone: string | null })[];
}
