import { sb } from "@/lib/db";
import { json, fail, requireUser } from "@/lib/http";

export async function PATCH(req: Request) {
  const r = await requireUser();
  if ("res" in r) return r.res;
  const b = await req.json().catch(() => ({}));
  const name = String(b.name ?? r.user.name).trim();
  const phone = String(b.phone ?? r.user.phone ?? "").replace(/[^\d]/g, "").slice(-10);
  if (name.length < 2) return fail("Please enter your name.");
  if (phone && phone.length !== 10) return fail("Please enter a valid 10-digit mobile number.");
  const { error } = await (await sb()).from("profiles").update({
    name, phone: phone || null,
    company: String(b.company ?? r.user.company ?? "").trim() || null,
    role: String(b.role ?? r.user.role ?? "") || null,
  }).eq("id", r.user.id);
  if (error) return fail(error.message, 500);
  return json({ ok: true });
}
