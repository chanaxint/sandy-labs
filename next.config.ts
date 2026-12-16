import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * The Supabase project (accounts, lib/supabase), when one is configured at build time: the
 * browser may talk to it (https for auth and data, wss for realtime). Nothing is added
 * while NEXT_PUBLIC_SUPABASE_URL is unset.
 */
function supabaseSources(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && !isDev) return "";
    const wss = `${url.protocol === "https:" ? "wss:" : "ws:"}//${url.host}`;
    return ` ${url.origin} ${wss}`;
  } catch {
    return "";
  }
}

/**
 * Content Security Policy. The site loads nothing from other origins: scripts, styles,
 * fonts (next/font, self-hosted), images, the film's byte ranges (fetch) and videos are all
 * same-origin; canvas, WebCodecs, GSAP and Lenis need no extra source. Inline scripts and
 * styles stay allowed ('unsafe-inline'): Next's static pages inline their bootstrap, and
 * the design uses inline styles; a nonce would force every page to render per request.
 * Dev adds what the dev server needs ('unsafe-eval' for fast refresh, its websocket).
 * The one exception: the Supabase project's origin in connect-src, once configured.
 * The Studio frames the site itself (same origin only).
 */
function buildCsp(extra = "") {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${extra}`,
    `style-src 'self' 'unsafe-inline'${extra}`,
    `img-src 'self' data: blob:${extra}`,
    "media-src 'self' blob:",
    `font-src 'self'${extra}`,
    `connect-src 'self'${supabaseSources()}${isDev ? " ws: wss:" : ""}${extra}`,
    "worker-src 'self' blob:",
    `frame-src 'self'${extra}`,
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self'${extra}`,
  ].join("; ");
}
const csp = buildCsp();
/**
 * The subscribe and card pages alone also let in iyzico's forms (its script, styles, frames and
 * calls, all on iyzico's own hosts; docs/billing-iyzico.md). Nothing else on the site does.
 */
const checkoutCsp = buildCsp(" https://*.iyzipay.com");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Only honoured over HTTPS (ignored on http://localhost).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image (Dockerfile; docs/server-setup.md); Vercel ignores it.
  ...(process.env.SANDY_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  reactStrictMode: true,
  // Hide the floating Next.js "N" badge shown in development.
  devIndicators: false,
  poweredByHeader: false,
  // Always inlined (empty unless the build sets it), so a normal production build drops the
  // journey's test hooks and tuning panel as dead code (components/journey/JourneyDebug.tsx).
  env: { NEXT_PUBLIC_TEST_HOOKS: process.env.NEXT_PUBLIC_TEST_HOOKS ?? "" },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Later entries win for the same header: iyzico's forms on the subscribe and card pages only.
      { source: "/workspace/:id/bots/subscribe", headers: [{ key: "Content-Security-Policy", value: checkoutCsp }] },
      { source: "/workspace/:id/bots/card", headers: [{ key: "Content-Security-Policy", value: checkoutCsp }] },
    ];
  },
};

export default nextConfig;
