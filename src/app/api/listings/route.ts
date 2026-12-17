import { createListing } from "@/lib/listings";
import { json, fail, requireUser } from "@/lib/http";
import { activeFields } from "@/lib/listing/schema";

export async function POST(req: Request) {
  const r = await requireUser({ active: true });
  if ("res" in r) return r.res;
  const b = await req.json().catch(() => ({}));
  const category = String(b.category || "");
  const data = b.data && typeof b.data === "object" ? b.data : {};
  const missing = activeFields(category, data).filter((f) => !f.optional && f.type !== "media" && (data[f.key] == null || data[f.key] === ""));
  if (missing.length) return fail(`Missing: ${missing.map((m) => m.label).join(", ")}`);
  if (!Array.isArray(data.photos) || data.photos.length === 0) return fail("Add at least one photo.");
  try {
    const l = await createListing(r.user.id, category, data);
    return json({ id: l.id, slug: l.slug, title: l.title });
  } catch (e) {
    return fail((e as Error).message);
  }
}
