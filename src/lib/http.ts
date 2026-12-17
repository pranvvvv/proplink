import "server-only";
import { NextResponse } from "next/server";
import { currentUser, type User } from "./auth";
import { subState } from "./plan";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function requireUser(opts: { active?: boolean } = {}): Promise<{ user: User } | { res: NextResponse }> {
  const user = await currentUser();
  if (!user) return { res: fail("Please log in first.", 401) };
  if (opts.active && subState(user).status === "expired") {
    return { res: fail("Your free trial has ended. Subscribe for ₹349/month to keep publishing.", 402) };
  }
  return { user };
}
