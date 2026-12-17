import "server-only";
import { cache } from "react";
import { sb, DAY } from "./db";

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  role: string | null;
  created_at: number;
  trial_ends_at: number;
  paid_until: number;
};

const USER_COLS = "id, name, email, phone, company, role, created_at, trial_ends_at, paid_until";

async function profile(id: string): Promise<User | null> {
  const { data } = await (await sb()).from("profiles").select(USER_COLS).eq("id", id).maybeSingle();
  return (data as User | null) ?? null;
}

export async function createUser(input: {
  name: string; email: string; password: string; phone?: string; company?: string; role?: string;
}): Promise<User> {
  const supabase = await sb();
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: { data: { name: input.name.trim(), phone: input.phone?.trim() || "", company: input.company?.trim() || "", role: input.role || "" } },
  });
  if (error) {
    if (/already|registered/i.test(error.message)) throw new Error("An account with this email already exists. Please log in.");
    throw new Error(error.message);
  }
  if (!data.session || !data.user) {
    // Supabase has "Confirm email" switched on: the account exists but cannot log in until the link is clicked.
    throw new Error("EMAIL_CONFIRMATION_REQUIRED");
  }
  const u = await profile(data.user.id);
  if (!u) throw new Error("Account was created but the profile is missing — has supabase/schema.sql been run?");
  return u;
}

export async function verifyLogin(email: string, password: string): Promise<User | null> {
  const { data, error } = await (await sb()).auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error || !data.user) return null;
  return profile(data.user.id);
}

export async function endSession() {
  await (await sb()).auth.signOut();
}

export const currentUser = cache(async (): Promise<User | null> => {
  // getClaims() checks the signed JWT locally — one fewer Supabase request per page view than getUser().
  const { data } = await (await sb()).auth.getClaims();
  const id = data?.claims?.sub;
  return id ? profile(id) : null;
});

export function isAdmin(u: User | null) {
  if (!u) return false;
  const list = (process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(u.email.toLowerCase());
}

export { DAY };
