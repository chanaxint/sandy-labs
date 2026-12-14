import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/db/types";
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";

/**
 * Two jobs, by path:
 *  - /studio: the Story Studio lock (below, unchanged).
 *  - /dashboard, /account, /workspace/*, /internal/*, /auth/*, /api/*: the Supabase session is
 *    refreshed (its cookies renewed on the response), and signed-out visitors to /dashboard,
 *    /workspace/* and /internal/* are sent to sign in (`next` brings them back). Only while Supabase is
 *    configured; until then the pages show their own "not connected yet" state.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/studio" || path.startsWith("/studio/")) return studioLock(request);
  return accountSession(request);
}

/**
 * The Story Studio (/studio) is an internal layout tool. In development it is open; in
 * production it is closed (404) unless `STUDIO_PASSWORD` is set on the server, and then
 * it asks for that password (HTTP Basic auth, any user name). Nothing else is affected.
 */
function studioLock(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();
  const password = process.env.STUDIO_PASSWORD;
  if (!password) return new NextResponse("Not found", { status: 404 });

  const header = request.headers.get("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const decoded = atob(encoded);
    const given = decoded.slice(decoded.indexOf(":") + 1);
    if (safeEqual(given, password)) return NextResponse.next();
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Sandy Labs Studio", charset="UTF-8"' },
  });
}

/** Compares without stopping at the first difference (no timing hint about the password). */
function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** Refreshes the visitor's Supabase session; sends signed-out visitors of private pages to sign in. */
async function accountSession(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Verifies the token (and refreshes it when due); nothing may run between the client and this.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const path = request.nextUrl.pathname;
  const isPrivate =
    path === "/dashboard" || path === "/account" || path === "/workspace" || path.startsWith("/workspace/") || path === "/internal" || path.startsWith("/internal/");
  if (!signedIn && isPrivate) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/sign-in";
    url.search = "";
    url.searchParams.set("next", `${path}${request.nextUrl.search}`);
    const redirect = NextResponse.redirect(url);
    // Keep any cookie changes (a cleared, expired session) on the redirect too.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/studio", "/studio/:path*", "/dashboard", "/account", "/workspace/:path*", "/internal/:path*", "/auth/:path*", "/api/:path*"],
};
