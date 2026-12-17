import { createUser } from "@/lib/auth";
import { json, fail } from "@/lib/http";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim();
  const email = String(b.email || "").trim();
  const password = String(b.password || "");
  const phone = String(b.phone || "").replace(/[^\d+]/g, "");
  if (name.length < 2) return fail("Please enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Please enter a valid email.");
  if (!/^(\+?91)?\d{10}$/.test(phone)) return fail("Please enter a valid 10-digit mobile number.");
  if (password.length < 6) return fail("Password must be at least 6 characters.");
  try {
    const user = await createUser({ name, email, password, phone: phone.slice(-10), company: b.company, role: b.role });
    return json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, company: user.company } });
  } catch (e) {
    const m = (e as Error).message;
    if (m === "EMAIL_CONFIRMATION_REQUIRED") return fail("Account created — check your email and click the confirmation link, then log in.", 202);
    return fail(m, 409);
  }
}
