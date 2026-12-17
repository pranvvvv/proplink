import { deleteListing, updateListing } from "@/lib/listings";
import { json, fail, requireUser } from "@/lib/http";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const r = await requireUser({ active: true });
  if ("res" in r) return r.res;
  const { id } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  const status = b.status === "paused" || b.status === "published" ? b.status : undefined;
  const l = await updateListing(id, r.user.id, { data: b.data, title: typeof b.title === "string" ? b.title : undefined, status });
  if (!l) return fail("Listing not found", 404);
  return json({ id: l.id, slug: l.slug, title: l.title, status: l.status });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("res" in r) return r.res;
  const { id } = await ctx.params;
  return (await deleteListing(id, r.user.id)) ? json({ ok: true }) : fail("Listing not found", 404);
}
