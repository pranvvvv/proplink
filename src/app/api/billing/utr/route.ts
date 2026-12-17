import { submitUtr } from "@/lib/billing";
import { json, fail, requireUser } from "@/lib/http";

export async function POST(req: Request) {
  const r = await requireUser();
  if ("res" in r) return r.res;
  const b = await req.json().catch(() => ({}));
  try {
    await submitUtr(r.user.id, String(b.orderId || ""), String(b.utr || ""));
    return json({ ok: true });
  } catch (e) {
    return fail((e as Error).message);
  }
}
