import "server-only";
import { customAlphabet, nanoid } from "nanoid";
import { sb, now } from "./db";
import { categoryById, type ListingData, type MediaRef } from "./listing/schema";
import { makeTitle } from "./listing/format";

export type Listing = {
  id: string; slug: string; user_id: string; category: string; title: string;
  data: ListingData; status: "published" | "paused"; views: number; created_at: number; updated_at: number;
};
export type PublicOwner = { name: string; phone: string | null; company: string | null; role: string | null; active: boolean };

const shortId = customAlphabet("abcdefghjkmnpqrstuvwxyz23456789", 6);
const MEDIA_KEYS = ["photos", "videos", "floorplans", "documents"] as const;

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 60).replace(/-+$/, "");
}

// Only keep media the user actually owns (RLS already limits the media table to the caller's rows).
async function sanitize(data: ListingData): Promise<ListingData> {
  const supabase = await sb();
  const clean: ListingData = { ...data };
  delete clean.descriptionDraft;
  const ids = MEDIA_KEYS.flatMap((k) => ((data[k] as MediaRef[] | undefined) || []).map((m) => m?.id).filter((x): x is string => typeof x === "string"));
  const owned = new Set<string>();
  if (ids.length) {
    const { data: rows } = await supabase.from("media").select("id").in("id", ids);
    (rows || []).forEach((r) => owned.add(r.id as string));
  }
  for (const k of MEDIA_KEYS) {
    const arr = (data[k] as MediaRef[] | undefined) || [];
    clean[k] = arr.filter((m) => m && owned.has(m.id)).map((m) => ({
      id: m.id, kind: m.kind, url: m.url, name: String(m.name).slice(0, 200),
      label: m.label ? String(m.label).slice(0, 80) : undefined, mime: m.mime, size: m.size,
    }));
  }
  return clean;
}

async function linkMedia(listingId: string, data: ListingData) {
  const supabase = await sb();
  const jobs: PromiseLike<unknown>[] = [];
  for (const k of MEDIA_KEYS) {
    ((data[k] as MediaRef[]) || []).forEach((m, i) => {
      jobs.push(supabase.from("media").update({ listing_id: listingId, sort: i, label: m.label || null }).eq("id", m.id));
    });
  }
  await Promise.all(jobs);
}

export async function createListing(userId: string, category: string, data: ListingData): Promise<Listing> {
  if (!categoryById(category)) throw new Error("Unknown listing type");
  const clean = await sanitize(data);
  const title = makeTitle(category, clean);
  const id = nanoid();
  const slug = `${slugify(title) || "listing"}-${shortId()}`;
  const t = now();
  const { data: row, error } = await (await sb()).from("listings")
    .insert({ id, slug, user_id: userId, category, title, data: clean, status: "published", views: 0, created_at: t, updated_at: t })
    .select("*").single();
  if (error) throw new Error(error.code === "42501" ? "Your free trial has ended. Subscribe to keep publishing." : error.message);
  await linkMedia(id, clean);
  return row as Listing;
}

export async function updateListing(id: string, userId: string, patch: { data?: ListingData; title?: string; status?: "published" | "paused" }): Promise<Listing | undefined> {
  const cur = await getListing(id);
  if (!cur || cur.user_id !== userId) return undefined;
  const data = patch.data ? await sanitize(patch.data) : cur.data;
  const title = (patch.title ?? cur.title).trim().slice(0, 140) || makeTitle(cur.category, data);
  const status = patch.status ?? cur.status;
  const { error } = await (await sb()).from("listings").update({ data, title, status, updated_at: now() }).eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
  if (patch.data) await linkMedia(id, data);
  return getListing(id);
}

export async function deleteListing(id: string, userId: string) {
  const supabase = await sb();
  // Cascade deletes the media rows but not the files in Storage — remove them or they eat the 1 GB free quota forever.
  const { data: files } = await supabase.from("media").select("file").eq("listing_id", id).eq("user_id", userId);
  if (files?.length) await supabase.storage.from("media").remove(files.map((f) => f.file as string));
  const { data } = await supabase.from("listings").delete().eq("id", id).eq("user_id", userId).select("id");
  return (data?.length ?? 0) > 0;
}

/** The caller's own listing (RLS hides everyone else's). */
export async function getListing(id: string) {
  const { data } = await (await sb()).from("listings").select("*").eq("id", id).maybeSingle();
  return (data as Listing | null) ?? undefined;
}

/** A published listing as the public sees it: private notes stripped, plus the owner's contact details. */
export async function getPublicListing(slug: string): Promise<{ listing: Listing; owner: PublicOwner } | undefined> {
  const { data } = await (await sb()).from("public_listings").select("*").eq("slug", slug).maybeSingle();
  if (!data) return undefined;
  const { owner_name, owner_phone, owner_company, owner_role, owner_active, ...listing } = data;
  return { listing: listing as Listing, owner: { name: owner_name, phone: owner_phone, company: owner_company, role: owner_role, active: Boolean(owner_active) } };
}

/** The caller's own listing by slug — lets owners preview paused / expired pages. */
export async function getOwnListingBySlug(slug: string) {
  const { data } = await (await sb()).from("listings").select("*").eq("slug", slug).maybeSingle();
  return (data as Listing | null) ?? undefined;
}

export async function listingsForUser(userId: string) {
  const { data } = await (await sb()).from("listings").select("*, leads(count)").eq("user_id", userId).order("updated_at", { ascending: false });
  return (data || []).map((r) => {
    const { leads, ...l } = r as Listing & { leads: { count: number }[] };
    return { ...l, lead_count: leads?.[0]?.count ?? 0 };
  });
}

const seen = new Map<string, number>();

/** Counts a view at most once per visitor per listing per 30 min, so refreshes and bots don't burn database writes. */
export async function bumpViews(slug: string, visitor: string) {
  const key = `${visitor}:${slug}`;
  const t = Date.now();
  if ((seen.get(key) || 0) > t - 30 * 60_000) return;
  if (seen.size > 5000) for (const [k, v] of seen) if (v < t - 30 * 60_000) seen.delete(k);
  seen.set(key, t);
  await (await sb()).rpc("bump_views", { p_slug: slug });
}

export function publicData(d: ListingData): ListingData {
  const { privateNotes: _p, descriptionDraft: _d, ...rest } = d;
  void _p; void _d;
  return rest;
}

export type Lead = { id: string; listing_id: string; name: string; phone: string; message: string | null; created_at: number; listing_title?: string; listing_slug?: string };

export async function addLead(listingId: string, name: string, phone: string, message?: string) {
  const { error } = await (await sb()).from("leads").insert({
    id: nanoid(), listing_id: listingId, name: name.slice(0, 80), phone: phone.slice(0, 20), message: message?.slice(0, 1000) || null, created_at: now(),
  });
  if (error) throw new Error(error.message);
}

export async function leadCount(userId: string) {
  // head:true returns only the count — no rows transferred.
  const { count } = await (await sb()).from("leads").select("id, listings!inner(user_id)", { count: "exact", head: true }).eq("listings.user_id", userId);
  return count ?? 0;
}

export async function leadsForUser(userId: string, listingId?: string, limit = 100): Promise<Lead[]> {
  let q = (await sb()).from("leads").select("*, listings!inner(title, slug, user_id)").eq("listings.user_id", userId);
  if (listingId) q = q.eq("listing_id", listingId);
  const { data } = await q.order("created_at", { ascending: false }).limit(limit);
  return (data || []).map((r) => {
    const { listings, ...ld } = r as Lead & { listings: { title: string; slug: string } };
    return { ...ld, listing_title: listings?.title, listing_slug: listings?.slug };
  });
}
