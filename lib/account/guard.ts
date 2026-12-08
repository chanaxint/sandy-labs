import "server-only";
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/data/rateLimit";

/**
 * Abuse guards shared by the account's server actions and API routes: the client's IP
 * address, the rate limits (fixed windows in the database, keys hashed in
 * lib/data/rateLimit.ts), the JSON body size, and one catch-all so a route never sends a
 * stack trace or an internal message to the browser.
 */

/** Largest JSON body an account API route reads (the start-flow draft fits well within it). */
export const maxJsonBytes = 32 * 1024;

/**
 * The visitor's IP address: the first hop of x-forwarded-for (set by the hosting proxy),
 * else x-real-ip. "unknown" when neither is present (then all such visitors share a key,
 * which only makes the limit stricter).
 */
export function clientIp(headers: Headers): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (first || headers.get("x-real-ip")?.trim() || "unknown").slice(0, 64);
}

/** One limit: `max` hits per `windowSeconds` for one bucket and key. */
export type Limit = { bucket: string; key: string; windowSeconds: number; max: number };

/** Counts one hit against each limit, in order; false as soon as one is over (the rest are not counted). */
export async function withinLimits(...limits: Limit[]): Promise<boolean> {
  for (const l of limits) {
    if (!(await rateLimit(l.bucket, l.key, l.windowSeconds, l.max))) return false;
  }
  return true;
}

/** The API's answer when a limit is reached: generic, the same for every route. */
export function tooMany(retryAfterSeconds?: number) {
  return NextResponse.json(
    { error: "rate_limited" },
    { status: 429, headers: retryAfterSeconds ? { "retry-after": String(Math.ceil(retryAfterSeconds)) } : undefined },
  );
}

/** A route handler wrapped so any unexpected failure is a plain `{ error: "generic" }` (500). */
export function guarded<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch {
      return NextResponse.json({ error: "generic" }, { status: 500 });
    }
  };
}

export const minute = 60;
export const hour = 60 * 60;
export const day = 24 * hour;
