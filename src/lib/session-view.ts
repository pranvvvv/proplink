import "server-only";
import { currentUser, isAdmin, type User } from "./auth";
import { subState } from "./plan";
import type { HeaderUser } from "@/components/SiteHeader";

export async function viewer(): Promise<{ user: User | null; header: HeaderUser }> {
  const user = await currentUser();
  if (!user) return { user: null, header: null };
  return { user, header: { name: user.name, email: user.email, sub: subState(user), isAdmin: isAdmin(user) } };
}

export function prettyPhone(p: string | null) {
  if (!p) return null;
  const d = p.replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p;
}
