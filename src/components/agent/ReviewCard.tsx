"use client";

import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Heading } from "@astryxdesign/core/Heading";
import { Pencil } from "lucide-react";
import { activeFields, SECTION_LABELS, type ListingData, type Section } from "@/lib/listing/schema";
import { displayValue, headlinePrice, makeTitle } from "@/lib/listing/format";

export function ReviewCard({ category, data, onEdit, onPublish, publishing, error }: {
  category: string; data: ListingData; onEdit: (key: string) => void; onPublish: () => void; publishing: boolean; error?: string | null;
}) {
  const fields = activeFields(category, data).filter((f) => f.type !== "media");
  const sections = Array.from(new Set(fields.map((f) => f.section))) as Section[];
  const price = headlinePrice(category, data);
  const photos = data.photos || [];
  return (
    <article className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      {photos.length > 0 && (
        <span className="pl-scroll-x flex gap-1 overflow-x-auto">
          {photos.slice(0, 8).map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={p.url} alt={p.label || ""} className="h-28 w-40 shrink-0 object-cover first:w-56" />
          ))}
        </span>
      )}
      <span className="flex flex-col gap-1 p-4">
        <Heading level={3}>{makeTitle(category, data)}</Heading>
        <Text size="lg" weight="semibold" color="accent">{price.amount} <Text color="secondary" size="sm">{price.suffix}</Text></Text>
        <Text type="supporting" color="secondary">
          {(data.photos || []).length} photos · {(data.videos || []).length} videos · {(data.floorplans || []).length} floor plans · {(data.documents || []).length} documents
        </Text>
      </span>
      <span className="flex flex-col">
        {sections.map((s) => (
          <span key={s} className="flex flex-col border-t border-border">
            <Text type="label" color="secondary" display="block"><span className="block px-4 pt-3 pb-1 text-xs uppercase tracking-wide">{SECTION_LABELS[s]}</span></Text>
            {fields.filter((f) => f.section === s).map((f) => {
              const v = displayValue(f, data[f.key]);
              return (
                <button key={f.key} type="button" onClick={() => onEdit(f.key)}
                  className="group flex w-full items-start justify-between gap-4 px-4 py-2 text-left hover:bg-surface focus-visible:bg-surface focus-visible:outline-none">
                  <Text size="sm" color="secondary">{f.label}</Text>
                  <span className="flex min-w-0 items-start gap-2">
                    <Text size="sm" weight="medium" maxLines={f.type === "longtext" ? 2 : 1} justify="end">{v || "—"}</Text>
                    <Pencil size={14} className="mt-0.5 shrink-0 text-secondary opacity-40 group-hover:opacity-100" aria-hidden />
                  </span>
                </button>
              );
            })}
          </span>
        ))}
      </span>
      <span className="flex flex-col gap-2 border-t border-border p-4">
        {error && <Text size="sm" color="accent">{error}</Text>}
        <Button label="Publish & get my link" variant="primary" size="lg" width="100%" isLoading={publishing} onClick={onPublish} />
        <Text type="supporting" color="secondary" justify="center" display="block">You can edit anything later from your dashboard.</Text>
      </span>
    </article>
  );
}
