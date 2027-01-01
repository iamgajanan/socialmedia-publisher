import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  return url && publishableKey ? { url, publishableKey } : null;
}

// Readable without a session. OAuth reviewers and users must be able to open
// the legal pages before signing in. Matched exactly, not by prefix.
const PUBLIC_PAGES = new Set(["/", "/privacy", "/terms", "/help"]);

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const config = getSupabaseConfig();

  if (!config) {
    return supabaseResponse;
  }

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const isPublicRoute =
    PUBLIC_PAGES.has(request.nextUrl.pathname) ||
    request.nextUrl.pathname.startsWith("/team/join/") ||
    request.nextUrl.pathname.startsWith("/auth") || request.nextUrl.pathname.startsWith("/api/cron") || request.nextUrl.pathname === "/api/jobs/run" || request.nextUrl.pathname === "/api/billing/webhook";

  if (!isPublicRoute && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
