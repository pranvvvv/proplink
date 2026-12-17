import { redirect } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { BillingClient } from "@/components/pages/BillingClient";
import { viewer } from "@/lib/session-view";
import { paymentsForUser, paymentMode } from "@/lib/billing";
import { PLAN } from "@/lib/plan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Subscription" };

const fmt = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const STATUS: Record<string, { label: string; v: "success" | "warning" | "error" | "neutral" }> = {
  success: { label: "Paid", v: "success" }, pending_review: { label: "Verifying", v: "warning" }, rejected: { label: "Not found", v: "error" }, failed: { label: "Failed", v: "error" },
};

export default async function Billing({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { user, header } = await viewer();
  if (!user || !header) redirect("/login?next=/billing");
  const { status } = await searchParams;
  const sub = header.sub;
  const payments = await paymentsForUser(user.id);
  const pending = payments.some((p) => p.status === "pending_review");
  return (
    <>
      <SiteHeader user={header} active="billing" />
      <main className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-[1fr_400px]">
        <section className="flex flex-col gap-6">
          <span className="flex flex-col gap-2">
            <Heading level={1}>Subscription</Heading>
            {sub.status === "trial" && <Text color="secondary">You&apos;re on the free trial — <b>{sub.daysLeft} day{sub.daysLeft === 1 ? "" : "s"}</b> left (until {fmt(sub.activeUntil)}). Paying now adds 30 days after your trial ends.</Text>}
            {sub.status === "active" && <Text color="secondary">PropLink Pro is active until <b>{fmt(sub.activeUntil)}</b>. Renew any time — days are added on top.</Text>}
            {sub.status === "expired" && <Text color="secondary">Your trial or plan has ended and your links are paused. Pay ₹{PLAN.priceRupees} to bring them back instantly.</Text>}
          </span>
          {status === "success" && <Banner status="success" title="Payment received — thank you!" description="Your plan is active." />}
          {status === "pending" && <Banner status="info" title="Payment is processing" description="Refresh this page in a minute." />}
          {status === "failed" && <Banner status="error" title="Payment failed" description="No money was taken. Please try again." />}
          <ul className="flex flex-col gap-3">
            {["Unlimited listings and share links", "Photos, videos, floor plans and documents", "Leads with call & WhatsApp buttons", "Edit any listing — the link updates instantly", "Installable app for Android & iPhone"].map((x) => (
              <li key={x} className="flex items-center gap-3"><Check size={18} className="text-accent" aria-hidden /><Text>{x}</Text></li>
            ))}
          </ul>
          {payments.length > 0 && (
            <section className="flex flex-col gap-3">
              <Heading level={2}>Payment history</Heading>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 p-4">
                    <span className="flex flex-col">
                      <Text weight="medium">₹{p.amount_paise / 100} · {fmt(p.created_at)}</Text>
                      <Text type="supporting" color="secondary">{p.order_id}{p.utr ? ` · UTR ${p.utr}` : ""}</Text>
                    </span>
                    <Badge variant={STATUS[p.status]?.v || "neutral"} label={STATUS[p.status]?.label || p.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
        <aside>
          <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6 shadow-md">
            <span className="flex flex-col gap-1">
              <Text weight="semibold" color="accent">{PLAN.name}</Text>
              <span className="flex items-baseline gap-2"><span className="text-4xl font-semibold tracking-tight text-primary">₹{PLAN.priceRupees}</span><Text color="secondary">/ 30 days</Text></span>
              <Text type="supporting" color="secondary">{paymentMode() === "upi-qr" ? "Direct UPI — zero commission" : `Secure checkout via ${paymentMode() === "phonepe" ? "PhonePe" : "Paytm"}`}</Text>
            </span>
            <BillingClient price={PLAN.priceRupees} hasPending={pending} />
          </section>
        </aside>
      </main>
    </>
  );
}
