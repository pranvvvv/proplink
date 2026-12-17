import { notFound } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { SiteHeader } from "@/components/SiteHeader";
import { AdminPayments } from "@/components/pages/AdminPayments";
import { viewer } from "@/lib/session-view";
import { isAdmin } from "@/lib/auth";
import { pendingPayments } from "@/lib/billing";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin" };

export default async function Admin() {
  // eslint-disable-next-line react-hooks/purity
  const nowTs = Date.now();
  const { user, header } = await viewer();
  if (!isAdmin(user)) notFound();
  const stats = db().prepare(`SELECT (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM listings) listings, (SELECT COUNT(*) FROM users WHERE paid_until > ?) paying, (SELECT COALESCE(SUM(amount_paise),0) FROM payments WHERE status='success') revenue`)
    .get(nowTs) as Record<string, number>;
  return (
    <>
      <SiteHeader user={header} active="admin" />
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10">
        <Heading level={1}>Admin</Heading>
        <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4">
          {[["Users", stats.users], ["Listings", stats.listings], ["Paying", stats.paying], ["Revenue", `₹${(stats.revenue / 100).toLocaleString("en-IN")}`]].map(([k, v], i) => (
            <span key={k} className={`flex flex-col gap-1 p-5 ${i ? "border-l border-border" : ""}`}><dt><Text type="supporting" color="secondary">{k}</Text></dt><dd className="text-2xl font-semibold text-primary">{v}</dd></span>
          ))}
        </dl>
        <section className="flex flex-col gap-3">
          <Heading level={2}>UPI payments to verify</Heading>
          <Text color="secondary">Check each UTR against your bank / UPI app statement for ₹349 before approving. Approving adds 30 days to that user&apos;s plan.</Text>
          <AdminPayments rows={pendingPayments()} />
        </section>
      </main>
    </>
  );
}
