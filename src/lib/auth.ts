import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import { db, now, DAY } from "./db";
import { PLAN } from "./plan";

const COOKIE = "pl_session";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set in production");
  }
  return new TextEncoder().encode(s || "dev-only-insecure-secret-change-me");
}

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

export function getUserById(id: string): User | undefined {
  return db().prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`).get(id) as User | undefined;
}

export async function createUser(input: {
  name: string; email: string; password: string; phone?: string; company?: string; role?: string;
}): Promise<User> {
  const email = input.email.trim().toLowerCase();
  const exists = db().prepare("SELECT 1 FROM users WHERE email = ?").get(email);
  if (exists) throw new Error("An account with this email already exists. Please log in.");
  const id = nanoid();
  const t = now();
  const hash = await bcrypt.hash(input.password, 10);
  db().prepare(
    `INSERT INTO users (id, name, email, phone, company, role, password_hash, created_at, trial_ends_at, paid_until)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
  ).run(id, input.name.trim(), email, input.phone?.trim() || null, input.company?.trim() || null,
        input.role || null, hash, t, t + PLAN.trialDays * DAY);
  return getUserById(id)!;
}

export async function verifyLogin(email: string, password: string): Promise<User | null> {
  const row = db().prepare("SELECT id, password_hash FROM users WHERE email = ?")
    .get(email.trim().toLowerCase()) as { id: string; password_hash: string } | undefined;
  if (!row) return null;
  const ok = await bcrypt.compare(password, row.password_hash);
  return ok ? getUserById(row.id)! : null;
}

export async function startSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return (payload.sub && getUserById(payload.sub)) || null;
  } catch {
    return null;
  }
}

export function isAdmin(u: User | null) {
  if (!u) return false;
  const list = (process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(u.email.toLowerCase());
}

export { DAY };
