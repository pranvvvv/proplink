import fs from "node:fs/promises";
import path from "node:path";
import { db, UPLOAD_DIR } from "@/lib/db";
import { json, fail, requireUser } from "@/lib/http";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const r = await requireUser();
  if ("res" in r) return r.res;
  const { id } = await ctx.params;
  const row = db().prepare("SELECT file FROM media WHERE id = ? AND user_id = ?").get(id, r.user.id) as { file: string } | undefined;
  if (!row) return fail("Not found", 404);
  db().prepare("DELETE FROM media WHERE id = ?").run(id);
  await fs.unlink(path.join(UPLOAD_DIR, row.file)).catch(() => {});
  return json({ ok: true });
}
