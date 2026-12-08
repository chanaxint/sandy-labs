import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashIdentifier } from "./hash";

/**
 * One hit against a fixed-window rate limit (rpc hit_rate_limit, db/migrations/0003):
 * true = allowed, false = over `max` hits in the current `windowSeconds` window. The key
 * (an IP address, a user id, an e-mail) is hashed here, so the database never holds it in
 * the clear. Returns true while Supabase isn't configured (nothing to count in); if the
 * database call fails, also true: the limit is a guard against abuse, not a lock.
 */
export async function rateLimit(bucket: string, key: string, windowSeconds: number, max: number): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return true;
  const { data, error } = await admin.rpc("hit_rate_limit", {
    p_bucket: bucket.slice(0, 64),
    p_key: hashIdentifier(key),
    p_window_seconds: Math.min(604_800, Math.max(1, Math.floor(windowSeconds))),
    p_max: Math.max(0, Math.floor(max)),
  });
  if (error) return true;
  return data !== false;
}
