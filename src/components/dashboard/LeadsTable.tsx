"use client";

import Link from "next/link";
import { Table } from "@astryxdesign/core/Table";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { MessageCircle, Phone } from "lucide-react";

export type LeadRow = { id: string; name: string; phone: string; message: string | null; created_at: number; listing_title?: string; listing_id?: string };

export function LeadsTable({ leads, showListing = true }: { leads: LeadRow[]; showListing?: boolean }) {
  if (!leads.length) return <EmptyState title="No enquiries yet" description="When someone fills the enquiry form on your listing page, they'll appear here." isCompact />;
  return (
    <span className="block overflow-x-auto rounded-xl border border-border bg-card">
      <Table
        data={leads}
        idKey="id"
        hasHover
        columns={[
          { key: "name", header: "Name", renderCell: (r: LeadRow) => <span className="flex flex-col"><Text weight="medium">{r.name}</Text><Text type="supporting" color="secondary">+91 {r.phone}</Text></span> },
          ...(showListing ? [{ key: "listing", header: "Listing", renderCell: (r: LeadRow) => <Link href={`/dashboard/listings/${r.listing_id}`} className="text-sm hover:underline"><Text size="sm" maxLines={1}>{r.listing_title}</Text></Link> }] : []),
          { key: "message", header: "Message", renderCell: (r: LeadRow) => <Text size="sm" color="secondary" maxLines={2}>{r.message || "—"}</Text> },
          { key: "when", header: "Received", renderCell: (r: LeadRow) => <Text size="sm" color="secondary">{new Date(r.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</Text> },
          { key: "act", header: "", align: "end", renderCell: (r: LeadRow) => (
            <span className="flex justify-end gap-1">
              <Button label="Call" size="sm" isIconOnly icon={<Phone size={14} />} href={`tel:+91${r.phone}`} />
              <Button label="WhatsApp" size="sm" isIconOnly icon={<MessageCircle size={14} />} href={`https://wa.me/91${r.phone}?text=${encodeURIComponent(`Hi ${r.name}, thanks for your enquiry about ${r.listing_title || "the property"}.`)}`} target="_blank" />
            </span>
          ) },
        ]}
      />
    </span>
  );
}
