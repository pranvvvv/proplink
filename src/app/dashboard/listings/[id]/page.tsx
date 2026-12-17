import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { SiteHeader } from "@/components/SiteHeader";
import { ListingEditor } from "@/components/dashboard/ListingEditor";
import { LeadsTable } from "@/components/dashboard/LeadsTable";
import { viewer } from "@/lib/session-view";
import { getListing, leadsForUser } from "@/lib/listings";
import { categoryById } from "@/lib/listing/schema";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit listing" };

export default async function EditListing({ params }: { params: Promise<{ id: string }> }) {
  const { user, header } = await viewer();
  const { id } = await params;
  if (!user) redirect(`/login?next=/dashboard/listings/${id}`);
  const l = await getListing(id);
  if (!l || l.user_id !== user.id) notFound();
  const leads = await leadsForUser(user.id, l.id);
  return (
    <>
      <SiteHeader user={header} active="dashboard" />
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
        <span className="flex flex-col gap-1">
          <Link href="/dashboard" className="text-sm text-secondary hover:text-primary">← My listings</Link>
          <Heading level={1}>{l.title}</Heading>
          <Text color="secondary">{categoryById(l.category)?.label} · {l.views} views · {leads.length} leads</Text>
        </span>
        <ListingEditor listing={{ id: l.id, slug: l.slug, title: l.title, status: l.status, category: l.category, data: l.data }} />
        <section className="flex flex-col gap-4">
          <Heading level={2}>Enquiries for this listing</Heading>
          <LeadsTable leads={leads} showListing={false} />
        </section>
      </main>
    </>
  );
}
