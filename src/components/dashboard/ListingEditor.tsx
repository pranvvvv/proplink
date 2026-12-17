"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Banner } from "@astryxdesign/core/Banner";
import { useToast } from "@astryxdesign/core/Toast";
import { Check, ExternalLink, Lock, Sparkles } from "lucide-react";
import { MediaUploader } from "../MediaUploader";
import { PublishedCard } from "../agent/PublishedCard";
import { activeFields, SECTION_LABELS, type Field, type ListingData, type MediaRef, type Section } from "@/lib/listing/schema";
import { displayValue, makeDescription, makeTitle } from "@/lib/listing/format";
import { parseFor } from "@/lib/listing/parse";

const RAW_TYPES = new Set(["price", "area", "floor", "phone", "email", "number", "date"]);

export function ListingEditor({ listing }: { listing: { id: string; slug: string; title: string; status: string; category: string; data: ListingData } }) {
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<ListingData>(listing.data);
  const [title, setTitle] = useState(listing.title);
  const [live, setLive] = useState(listing.status === "published");
  const [raw, setRaw] = useState<Record<string, string>>(() => {
    const r: Record<string, string> = {};
    for (const f of activeFields(listing.category, listing.data)) if (RAW_TYPES.has(f.type)) r[f.key] = f.type === "date" ? String(listing.data[f.key] ?? "") : displayValue(f, listing.data[f.key]).replace(/^₹/, "");
    return r;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const fields = useMemo(() => activeFields(listing.category, data), [listing.category, data]);
  const sections = Array.from(new Set(fields.map((f) => f.section))) as Section[];
  const set = (k: string, v: unknown) => { setData((d) => ({ ...d, [k]: v })); setDirty(true); };

  async function save() {
    const next: ListingData = { ...data };
    const errs: Record<string, string> = {};
    for (const f of fields) {
      if (!RAW_TYPES.has(f.type)) continue;
      const v = (raw[f.key] || "").trim();
      if (!v) { if (!f.optional) errs[f.key] = "Required"; delete next[f.key]; continue; }
      const r = parseFor(f, v);
      if (r.ok) next[f.key] = r.value; else errs[f.key] = r.error.replace(/\*/g, "");
    }
    for (const f of fields) {
      if (!f.optional && f.type !== "media" && !RAW_TYPES.has(f.type) && (next[f.key] == null || next[f.key] === "")) errs[f.key] = "Required";
    }
    if (!(next.photos || []).length) errs.photos = "Add at least one photo";
    setErrors(errs);
    if (Object.keys(errs).length) { toast({ body: "Please fix the highlighted fields", type: "error" }); return; }
    setSaving(true);
    try {
      const r = await fetch(`/api/listings/${listing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: next, title, status: live ? "published" : "paused" }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Couldn't save");
      setData(next); setDirty(false);
      toast({ body: "Saved — your link is updated" });
      router.refresh();
    } catch (e) {
      toast({ body: (e as Error).message, type: "error" });
    } finally { setSaving(false); }
  }

  function renderField(f: Field) {
    const err = errors[f.key] ? { type: "error" as const, message: errors[f.key] } : undefined;
    const common = { label: f.label, isOptional: f.optional };
    switch (f.type) {
      case "media":
        return (
          <span key={f.key} className="flex flex-col gap-2 sm:col-span-2">
            <Text weight="semibold">{f.label}</Text>
            {errors[f.key] && <Text size="sm" color="accent">{errors[f.key]}</Text>}
            <MediaUploader kind={f.mediaKind!} value={(data[f.key] as MediaRef[]) || []} onChange={(v) => set(f.key, v)} />
          </span>
        );
      case "choice":
      case "yesno": {
        const opts = f.type === "yesno" ? ["Yes", "No"] : f.options || [];
        return <Selector key={f.key} {...common} options={opts} value={(data[f.key] as string) ?? null} hasClear onChange={(v) => set(f.key, v ?? undefined)} width="100%" status={err} />;
      }
      case "multi": {
        const cur = (data[f.key] as string[]) || [];
        const all = Array.from(new Set([...(f.options || []), ...cur]));
        return (
          <span key={f.key} className="flex flex-col gap-2 sm:col-span-2">
            <Text type="label">{f.label}</Text>
            <span className="flex flex-wrap gap-2">
              {all.map((o) => {
                const on = cur.includes(o);
                return <Button key={o} label={o} size="sm" variant={on ? "primary" : "secondary"} icon={on ? <Check size={14} /> : undefined} onClick={() => set(f.key, on ? cur.filter((x) => x !== o) : [...cur, o])} />;
              })}
            </span>
            {err && <Text size="sm" color="accent">{err.message}</Text>}
          </span>
        );
      }
      case "longtext":
        return (
          <span key={f.key} className="flex flex-col gap-2 sm:col-span-2">
            <TextArea {...common} value={String(data[f.key] ?? "")} onChange={(v) => set(f.key, v)} rows={f.key === "description" ? 7 : 3}
              description={f.key === "privateNotes" ? "Only you can see this. Never shown on the public page." : undefined} />
            {f.key === "description" && (
              <span><Button label="Rewrite from details" size="sm" variant="ghost" icon={<Sparkles size={14} />} onClick={() => set("description", makeDescription(listing.category, data))} /></span>
            )}
          </span>
        );
      default:
        if (RAW_TYPES.has(f.type)) {
          return <TextInput key={f.key} {...common} value={raw[f.key] || ""} onChange={(v) => { setRaw((r) => ({ ...r, [f.key]: v })); setDirty(true); }} placeholder={f.type === "price" ? "e.g. 85 lakh" : f.type === "area" ? "e.g. 1450 sqft" : f.type === "floor" ? "e.g. 7 of 14" : undefined} status={err} width="100%" />;
        }
        return <TextInput key={f.key} {...common} value={String(data[f.key] ?? "")} onChange={(v) => set(f.key, v)} status={err} width="100%" />;
    }
  }

  return (
    <span className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <span className="flex min-w-0 flex-col gap-8">
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
          <TextInput label="Listing title" value={title} onChange={(v) => { setTitle(v); setDirty(true); }} width="100%" />
          <span className="flex flex-wrap items-center justify-between gap-3">
            <Button label="Use suggested title" size="sm" variant="ghost" onClick={() => { setTitle(makeTitle(listing.category, data)); setDirty(true); }} />
            <Switch label={live ? "Live — anyone with the link can view" : "Paused — link shows ‘not available’"} value={live} onChange={(v) => { setLive(v); setDirty(true); }} />
          </span>
        </section>
        {sections.map((s) => (
          <section key={s} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
            <span className="flex items-center gap-2">
              <Heading level={2}>{SECTION_LABELS[s]}</Heading>
              {s === "story" && <Lock size={14} className="text-secondary" aria-hidden />}
            </span>
            <span className="grid gap-4 sm:grid-cols-2">{fields.filter((f) => f.section === s).map(renderField)}</span>
          </section>
        ))}
      </span>
      <aside>
        <span className="sticky top-20 flex flex-col gap-4">
          <span className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
            {dirty ? <Banner status="info" title="You have unsaved changes" /> : <Text color="secondary" size="sm">All changes saved.</Text>}
            <Button label="Save changes" variant="primary" size="lg" width="100%" isLoading={saving} onClick={save} />
            <Button label="View public page" icon={<ExternalLink size={16} />} href={`/p/${listing.slug}`} target="_blank" width="100%" />
          </span>
          <PublishedCard slug={listing.slug} title={title} id={listing.id} compact />
        </span>
      </aside>
    </span>
  );
}
