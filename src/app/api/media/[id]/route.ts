import { sb } from "@/lib/db";
import { json, fail, requireUser } from "@/lib/http";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("res" in r) return r.res;
  const { id } = await ctx.params;
  const supabase = await sb();
  const { data: row } = await supabase.from("media").select("file").eq("id", id).eq("user_id", r.user.id).maybeSingle();
  if (!row) return fail("Not found", 404);
  await supabase.from("media").delete().eq("id", id);
  await supabase.storage.from("media").remove([row.file as string]);
  return json({ ok: true });
}
