import type { NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  return createClient(request);
}

export const config = {
  // Free-tier saver: public pages (home, shared listings) never touch Supabase auth here.
  matcher: ["/dashboard/:path*", "/billing/:path*", "/admin/:path*", "/login", "/signup", "/api/auth/:path*"],
};
