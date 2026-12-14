import "server-only";
import { engineConfigured } from "@/lib/bots/engine";
import { signEngineToken } from "@/lib/bots/engineToken";
import { todaySchema, type Today } from "./today";

/**
 * Today's call list from the bot engine, details fetched live (engine/calls in the engine repo):
 *   POST {BOT_ENGINE_URL}/v1/internal/calls/today   { again }
 *   Authorization: Bearer <signed token: ws "internal", bot "calls", install "calls", rev 1, act "calls">
 * Nothing in the answer is stored here either: it goes to the owner's page and nowhere else.
 */
export type TodayResult = { ok: true; today: Today } | { ok: false; error: "not_configured" | "engine_down" };

export async function fetchToday(again: boolean): Promise<TodayResult> {
  if (!engineConfigured()) return { ok: false, error: "not_configured" };
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken({ ws: "internal", bot: "calls", install: "calls", rev: 1, act: "calls" }, process.env.BOT_ENGINE_SECRET ?? "");
  try {
    const res = await fetch(`${base}/v1/internal/calls/today`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ again }),
      // 35 places plus the ones skipped, one Google call each.
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
    const body = await res.json().catch(() => null);
    if (res.status === 409 && (body as { error?: string } | null)?.error === "not_configured") return { ok: false, error: "not_configured" };
    if (!res.ok) return { ok: false, error: "engine_down" };
    const parsed = todaySchema.safeParse(body);
    return parsed.success ? { ok: true, today: parsed.data } : { ok: false, error: "engine_down" };
  } catch {
    return { ok: false, error: "engine_down" };
  }
}
