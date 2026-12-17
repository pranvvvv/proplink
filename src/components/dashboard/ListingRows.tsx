"use client";

import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { Badge } from "@astryxdesign/core/Badge";
import { Text } from "@astryxdesign/core/Text";
import { DropdownMenu, DropdownMenuItem, DropdownMenuDivider } from "@astryxdesign/core/DropdownMenu";
import { useToast } from "@astryxdesign/core/Toast";
import { useRouter } from "next/navigation";
import { Eye, Home, MessageCircle, Users } from "lucide-react";
import { shareText } from "../agent/PublishedCard";

export type RowListing = { id: string; slug: string; title: string; status: string; views: number; leads: number; price: string; priceSuffix: string; cover?: string; place: string; updated: number; category: string };

export function ListingRows({ rows }: { rows: RowListing[] }) {
  const toast = useToast();
  const router = useRouter();
  const url = (slug: string) => `${window.location.origin}/p/${slug}`;
  async function setStatus(id: string, status: string) {
    const r = await fetch(`/api/listings/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    if (!r.ok) toast({ body: (await r.json()).error || "Couldn't update", type: "error" });
    else { toast({ body: status === "paused" ? "Listing paused — the link is hidden" : "Listing is live again" }); router.refresh(); }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this listing permanently? The link will stop working.")) return;
    await fetch(`/api/listings/${id}`, { method: "DELETE" });
    toast({ body: "Listing deleted" });
    router.refresh();
  }
  return (
    <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {rows.map((l) => (
        <li key={l.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
          <Link href={`/dashboard/listings/${l.id}`} className="flex min-w-0 flex-1 items-center gap-4">
            {l.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.cover} alt="" className="h-20 w-28 shrink-0 rounded-md object-cover" />
            ) : (
              <span className="grid h-20 w-28 shrink-0 place-items-center rounded-md bg-surface text-secondary"><Home size={24} aria-hidden /></span>
            )}
            <span className="flex min-w-0 flex-col gap-1">
              <span className="flex items-center gap-2">
                {l.status === "paused" ? <Badge variant="warning" label="Paused" /> : <Badge variant="success" label="Live" />}
                <Text type="supporting" color="secondary">{l.category}</Text>
              </span>
              <Text weight="semibold" maxLines={1}>{l.title}</Text>
              <Text size="sm" color="secondary" maxLines={1}>{l.price} {l.priceSuffix}{l.place ? ` · ${l.place}` : ""}</Text>
              <span className="flex items-center gap-4 text-secondary">
                <span className="flex items-center gap-1"><Eye size={14} aria-hidden /><Text type="supporting" color="secondary">{l.views} views</Text></span>
                <span className="flex items-center gap-1"><Users size={14} aria-hidden /><Text type="supporting" color="secondary">{l.leads} leads</Text></span>
              </span>
            </span>
          </Link>
          <span className="flex shrink-0 gap-2">
            <Button label="Share" size="sm" variant="primary" icon={<MessageCircle size={14} />}
              onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText(l.title, url(l.slug)))}`, "_blank")} />
            <Button label="Copy link" size="sm" onClick={async () => { await navigator.clipboard.writeText(url(l.slug)); toast({ body: "Link copied" }); }} />
            <DropdownMenu alignment="end" button={{ label: "More", size: "sm", variant: "ghost" }}>
              <DropdownMenuItem label="Open public page" onClick={() => window.open(`/p/${l.slug}`, "_blank")} />
              <DropdownMenuItem label="Edit details & media" onClick={() => router.push(`/dashboard/listings/${l.id}`)} />
              <DropdownMenuItem label={l.status === "paused" ? "Make live again" : "Pause (mark sold / rented)"} onClick={() => setStatus(l.id, l.status === "paused" ? "published" : "paused")} />
              <DropdownMenuDivider />
              <DropdownMenuItem label="Delete" onClick={() => remove(l.id)} />
            </DropdownMenu>
          </span>
        </li>
      ))}
    </ul>
  );
}
