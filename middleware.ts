import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/forgot-password",
    "/reset-password",
    "/set-password",
    "/dashboard",
    "/queue",
    "/quotes",
    "/quotes/:path*",
    "/jobs",
    "/jobs/:path*",
    "/invoices",
    "/invoices/:path*",
    "/contacts",
    "/contacts/:path*",
    "/calendar",
    "/inventory",
    "/schedule",
    "/schedule/:path*",
    "/catalogue",
    "/admin",
    "/admin/:path*",
    "/auth/callback",
  ],
};
