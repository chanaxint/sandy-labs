/**
 * Whether the person signed in (password, e-mail link, OTP…) within the last `seconds`, read
 * from the session's `amr` claim (Supabase: `[{ method, timestamp }]`, seconds). A refreshed
 * token keeps its first sign-in time, so an old session can't pass for a fresh one. Used before
 * the account is deleted.
 */
export function signedInWithin(claims: unknown, seconds: number, now = Date.now()): boolean {
  const amr = (claims as { amr?: unknown } | null)?.amr;
  if (!Array.isArray(amr)) return false;
  const latest = Math.max(
    0,
    ...amr.map((m) => (m && typeof m === "object" && typeof (m as { timestamp?: unknown }).timestamp === "number" ? (m as { timestamp: number }).timestamp : 0)),
  );
  if (!latest) return false;
  const age = now / 1000 - latest;
  return age >= -60 && age <= seconds;
}

/** How recent the sign-in must be to delete the account. */
export const reauthSeconds = 15 * 60;
