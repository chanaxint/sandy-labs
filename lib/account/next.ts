/**
 * Where to go after signing in, confirming an e-mail or resetting a password (`next`).
 * Only paths on this site are followed: an absolute URL, a protocol-relative one
 * ("//host"), a backslash trick ("/\host") or anything odd falls back to the dashboard,
 * so a link can never send someone elsewhere (no open redirect). Client-safe.
 */
export const defaultNext = "/dashboard";

const base = "http://same-site.invalid";

export function safeNext(raw: string | null | undefined, fallback: string = defaultNext): string {
  if (!raw || raw.length > 512) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
  // Backslashes and control characters: browsers may read "/\host" as another site.
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    const url = new URL(raw, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
