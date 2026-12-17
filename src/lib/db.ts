import "server-only";
import { cookies } from "next/headers";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

/** Supabase client acting as the current visitor (anonymous, or the logged-in user via cookies). Row Level Security applies. */
export const sb = async () => createClient(await cookies());

/**
 * Service-role client for server-to-server work with no user session (payment-provider webhooks).
 * Only available when SUPABASE_SERVICE_ROLE_KEY is set; never exposed to the browser.
 */
export const adminDb = () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createSupabaseAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
};

export const now = () => Date.now();
export const DAY = 24 * 60 * 60 * 1000;
