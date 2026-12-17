import { reviewPayment } from "@/lib/billing";
import { currentUser, isAdmin } from "@/lib/auth";
import { json, fail } from "@/lib/http";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!isAdmin(u)) return fail("Admins only", 403);
  const { id } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  if (b.action !== "approve" && b.action !== "reject") return fail("Unknown action");
  try {
    await reviewPayment(id, b.action);
    return json({ ok: true });
  } catch (e) {
    return fail((e as Error).message, 403);
  }
}
