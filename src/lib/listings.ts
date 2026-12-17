import "server-only";
import { customAlphabet, nanoid } from "nanoid";
import { db, now } from "./db";
import { categoryById, type ListingData, type MediaRef } from "./listing/schema";
import { makeTitle } from "./listing/format";

export type ListingRow = {
  id: string; slug: string; user_id: string; category: string; title: string;
  data: string; status: "published" | "paused"; views: number; created_at: number; updated_at: number;
};
export type Listing = Omit<ListingRow, "data"> & { data: ListingData };

const shortId = customAlphabet("abcdefghjkmnpqrstuvwxyz23456789", 6);
const MEDIA_KEYS = ["photos", "videos", "floorplans", "documents"] as const;

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 60).replace(/-+$/, "");
}

const parse = (r: ListingRow | undefined): Listing | undefined => (r ? { ...r, data: JSON.parse(r.data) } : undefined);

// Only keep media the user actually owns, and attach it to the listing.
function sanitize(userId: string, data: ListingData): ListingData {
  const clean: ListingData = { ...data };
  delete clean.descriptionDraft;
  for (const k of MEDIA_KEYS) {
    const arr = (data[k] as MediaRef[] | undefined) || [];
    const owned = arr.filter((m) => m && typeof m.id === "string" &&
      db().prepare("SELECT 1 FROM media WHERE id = ? AND user_id = ?").get(m.id, userId));
    clean[k] = owned.map((m) => ({ id: m.id, kind: m.kind, url: m.url, name: String(m.name).slice(0, 200), label: m.label ? String(m.label).slice(0, 80) : undefined, mime: m.mime, size: m.size }));
  }
  return clean;
}

function linkMedia(listingId: string, userId: string, data: ListingData) {
  const st = db().prepare("UPDATE media SET listing_id = ?, sort = ?, label = ? WHERE id = ? AND user_id = ?");
  for (const k of MEDIA_KEYS) ((data[k] as MediaRef[]) || []).forEach((m, i) => st.run(listingId, i, m.label || null, m.id, userId));
}

export function createListing(userId: string, category: string, data: ListingData): Listing {
  if (!categoryById(category)) throw new Error("Unknown listing type");
  const clean = sanitize(userId, data);
  const title = makeTitle(category, clean);
  const id = nanoid();
  const slug = `${slugify(title) || "listing"}-${shortId()}`;
  const t = now();
  db().prepare(`INSERT INTO listings (id, slug, user_id, category, title, data, status, views, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'published', 0, ?, ?)`).run(id, slug, userId, category, title, JSON.stringify(clean), t, t);
  linkMedia(id, userId, clean);
  return getListing(id)!;
}

export function updateListing(id: string, userId: string, patch: { data?: ListingData; title?: string; status?: "published" | "paused" }): Listing | undefined {
  const cur = getListing(id);
  if (!cur || cur.user_id !== userId) return undefined;
  const data = patch.data ? sanitize(userId, patch.data) : cur.data;
  const title = (patch.title ?? cur.title).trim().slice(0, 140) || makeTitle(cur.category, data);
  const status = patch.status ?? cur.status;
  db().prepare("UPDATE listings SET data = ?, title = ?, status = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(data), title, status, now(), id);
  if (patch.data) linkMedia(id, userId, data);
  return getListing(id);
}

export function deleteListing(id: string, userId: string) {
  return db().prepare("DELETE FROM listings WHERE id = ? AND user_id = ?").run(id, userId).changes > 0;
}

export function getListing(id: string) {
  return parse(db().prepare("SELECT * FROM listings WHERE id = ?").get(id) as ListingRow | undefined);
}

export function getListingBySlug(slug: string) {
  return parse(db().prepare("SELECT * FROM listings WHERE slug = ?").get(slug) as ListingRow | undefined);
}

export function listingsForUser(userId: string) {
  const rows = db().prepare(`SELECT l.*, (SELECT COUNT(*) FROM leads WHERE listing_id = l.id) AS lead_count
    FROM listings l WHERE user_id = ? ORDER BY updated_at DESC`).all(userId) as (ListingRow & { lead_count: number })[];
  return rows.map((r) => ({ ...parse(r)!, lead_count: r.lead_count }));
}

export function bumpViews(id: string) {
  db().prepare("UPDATE listings SET views = views + 1 WHERE id = ?").run(id);
}

export function publicData(d: ListingData): ListingData {
  const { privateNotes: _p, descriptionDraft: _d, ...rest } = d;
  void _p; void _d;
  return rest;
}

export type Lead = { id: string; listing_id: string; name: string; phone: string; message: string | null; created_at: number; listing_title?: string; listing_slug?: string };

export function addLead(listingId: string, name: string, phone: string, message?: string) {
  db().prepare("INSERT INTO leads (id, listing_id, name, phone, message, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(nanoid(), listingId, name.slice(0, 80), phone.slice(0, 20), message?.slice(0, 1000) || null, now());
}

export function leadsForUser(userId: string, listingId?: string): Lead[] {
  return db().prepare(`SELECT ld.*, l.title AS listing_title, l.slug AS listing_slug FROM leads ld JOIN listings l ON l.id = ld.listing_id
    WHERE l.user_id = ? ${listingId ? "AND l.id = ?" : ""} ORDER BY ld.created_at DESC LIMIT 500`)
    .all(...(listingId ? [userId, listingId] : [userId])) as Lead[];
}
