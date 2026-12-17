import { activatePayment, rejectPayment } from "@/lib/billing";
import { currentUser, isAdmin } from "@/lib/auth";
import { json, fail } from "@/lib/http";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!isAdmin(u)) return fail("Admins only", 403);
  const { id } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  if (b.action === "approve") activatePayment(id);
  else if (b.action === "reject") rejectPayment(id);
  else return fail("Unknown action");
  return json({ ok: true });
}
