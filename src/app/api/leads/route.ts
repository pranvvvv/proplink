import { addLead, getPublicListing } from "@/lib/listings";
import { json, fail } from "@/lib/http";

const recent = new Map<string, number>();

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const found = await getPublicListing(String(b.slug || ""));
  if (!found || found.listing.status !== "published") return fail("Listing not found", 404);
  const l = found.listing;
  const name = String(b.name || "").trim();
  const phone = String(b.phone || "").replace(/[^\d+]/g, "");
  if (name.length < 2) return fail("Please enter your name.");
  if (!/^(\+?91)?\d{10}$/.test(phone)) return fail("Please enter a valid 10-digit mobile number.");
  const key = `${l.id}:${phone}`;
  if ((recent.get(key) || 0) > Date.now() - 60_000) return json({ ok: true });
  recent.set(key, Date.now());
  try {
    await addLead(l.id, name, phone.slice(-10), String(b.message || "").trim());
  } catch {
    return fail("Could not send your enquiry. Please try again.", 502);
  }
  return json({ ok: true });
}
