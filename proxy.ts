import { NextResponse, type NextRequest } from "next/server";

/**
 * The Story Studio (/studio) is an internal layout tool. In development it is open; in
 * production it is closed (404) unless `STUDIO_PASSWORD` is set on the server, and then
 * it asks for that password (HTTP Basic auth, any user name). Nothing else is affected.
 */
export function proxy(request: NextRequest) {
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

export const config = { matcher: ["/studio", "/studio/:path*"] };
