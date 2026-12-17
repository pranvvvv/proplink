import { redirect } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Plus } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ListingRows } from "@/components/dashboard/ListingRows";
import { LeadsTable } from "@/components/dashboard/LeadsTable";
import { viewer } from "@/lib/session-view";
import { listingsForUser, leadsForUser, leadCount } from "@/lib/listings";
import { categoryById } from "@/lib/listing/schema";
import { headlinePrice, placeLine } from "@/lib/listing/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "My listings" };

export default async function Dashboard() {
  const { user, header } = await viewer();
  if (!user || !header) redirect("/login?next=/dashboard");
  const listings = await listingsForUser(user.id);
  const [leads, totalLeads] = await Promise.all([leadsForUser(user.id, undefined, 50), leadCount(user.id)]);
  const views = listings.reduce((a, l) => a + l.views, 0);
  const rows = listings.map((l) => {
    const p = headlinePrice(l.category, l.data);
    return { id: l.id, slug: l.slug, title: l.title, status: l.status, views: l.views, leads: l.lead_count, price: p.amount, priceSuffix: p.suffix, cover: l.data.photos?.[0]?.url, place: placeLine(l.data), updated: l.updated_at, category: categoryById(l.category)?.short || "" };
  });
  const sub = header.sub;
  return (
    <>
      <SiteHeader user={header} active="dashboard" />
      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8">
        {sub.status === "trial" && (
          <Banner status="info" title={`Free trial: ${sub.daysLeft} day${sub.daysLeft === 1 ? "" : "s"} left`} description="Subscribe any time for ₹349/month to keep your links live after the trial."
            endContent={<Button label="Subscribe" size="sm" variant="primary" href="/billing" />} />
        )}
        {sub.status === "expired" && (
          <Banner status="warning" title="Your trial has ended — your links are paused" description="Subscribe for ₹349/month by UPI and every link goes live again instantly."
            endContent={<Button label="Subscribe now" size="sm" variant="primary" href="/billing" />} />
        )}
        <span className="flex flex-wrap items-end justify-between gap-4">
          <span className="flex flex-col gap-1">
            <Heading level={1}>My listings</Heading>
            <Text color="secondary">Hi {user.name.split(" ")[0]} — share these links instead of sending files one by one.</Text>
          </span>
          <Button label="New listing" variant="primary" icon={<Plus size={16} />} href="/?new=1" />
        </span>
        <dl className="grid grid-cols-3 overflow-hidden rounded-xl border border-border bg-card">
          {[["Listings", listings.length], ["Total views", views], ["Leads", totalLeads]].map(([k, v], i) => (
            <span key={k} className={`flex flex-col gap-1 p-4 sm:p-5 ${i ? "border-l border-border" : ""}`}>
              <dt><Text type="supporting" color="secondary">{k}</Text></dt>
              <dd className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{v}</dd>
            </span>
          ))}
        </dl>
        {rows.length ? <ListingRows rows={rows} /> : (
          <span className="block rounded-xl border border-dashed border-border p-10">
            <EmptyState title="No listings yet" description="Chat with the assistant to create your first shareable property page in about 3 minutes."
              actions={<Button label="Create my first listing" variant="primary" href="/?new=1" />} />
          </span>
        )}
        <section className="flex flex-col gap-4">
          <Heading level={2}>Recent enquiries</Heading>
          <LeadsTable leads={leads} />
        </section>
      </main>
    </>
  );
}
