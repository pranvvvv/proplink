import { startSession, verifyLogin } from "@/lib/auth";
import { json, fail } from "@/lib/http";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const user = await verifyLogin(String(b.email || ""), String(b.password || ""));
  if (!user) return fail("Wrong email or password.", 401);
  await startSession(user.id);
  return json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, company: user.company } });
}
