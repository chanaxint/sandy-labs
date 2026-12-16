import "server-only";
import { engineConfigured } from "@/lib/bots/engine";
import { signEngineToken } from "@/lib/bots/engineToken";
import { placesSchema, todaySchema, type Places, type Today } from "./today";

/**
 * The call list from the bot engine, details fetched live for one team member (engine/calls in
 * the engine repo, contract rev 2):
 *   POST {BOT_ENGINE_URL}/v1/internal/calls/today    { again }    a caller's list for the day
 *   POST {BOT_ENGINE_URL}/v1/internal/calls/places   { ids }      places that are theirs (a closer's)
 *   Authorization: Bearer <signed token: ws "internal", bot "calls", install <user id>, rev 2, act "calls">
 * The engine checks the member's role and which places are theirs itself. Nothing in the answer
 * is stored here either: it goes to the member's page and nowhere else.
 */
type Fail = { ok: false; error: "not_configured" | "engine_down" | "forbidden" };
export type TodayResult = { ok: true; today: Today } | Fail;
export type PlacesResult = { ok: true; places: Places } | Fail;

async function call(path: string, userId: string, body: unknown, timeout: number): Promise<{ ok: true; body: unknown } | Fail> {
  if (!engineConfigured()) return { ok: false, error: "not_configured" };
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken({ ws: "internal", bot: "calls", install: userId, rev: 2, act: "calls" }, process.env.BOT_ENGINE_SECRET ?? "");
  try {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
      cache: "no-store",
    });
    const got = await res.json().catch(() => null);
    if (res.status === 409 && (got as { error?: string } | null)?.error === "not_configured") return { ok: false, error: "not_configured" };
    if (res.status === 403) return { ok: false, error: "forbidden" };
    if (!res.ok) return { ok: false, error: "engine_down" };
    return { ok: true, body: got };
  } catch {
    return { ok: false, error: "engine_down" };
  }
}

export async function fetchToday(userId: string, again: boolean): Promise<TodayResult> {
  // 35 places plus the ones skipped and the call-backs, one Google call each.
  const got = await call("/v1/internal/calls/today", userId, { again }, 90_000);
  if (!got.ok) return got;
  const parsed = todaySchema.safeParse(got.body);
  return parsed.success ? { ok: true, today: parsed.data } : { ok: false, error: "engine_down" };
}

export async function fetchPlaces(userId: string, ids: string[]): Promise<PlacesResult> {
  const got = await call("/v1/internal/calls/places", userId, { ids: ids.slice(0, 100) }, 90_000);
  if (!got.ok) return got;
  const parsed = placesSchema.safeParse(got.body);
  return parsed.success ? { ok: true, places: parsed.data } : { ok: false, error: "engine_down" };
}
