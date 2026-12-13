import "server-only";
import type { BotInstallRow } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { signEngineToken } from "./engineToken";

/**
 * The bot engine (docs/business-bots-platform.md): Sandy Labs' own server that runs the
 * bots, not part of this site. Settings come from:
 *   BOT_ENGINE_URL     its address, e.g. https://bots.example.com (server only)
 *   BOT_ENGINE_SECRET  the shared secret its calls are signed with (32+ characters, server only)
 * Until both are set nothing is sent and the workspace says the bots wait for the engine;
 * a bot is never shown as working unless the engine said so.
 *
 * The call (the engine's contract, to be built on its side):
 *   POST {BOT_ENGINE_URL}/v1/installs/{install id}/settings
 *   Authorization: Bearer <signed token: workspace, bot, install, revision, action "settings">
 *   { workspace_id, bot, revision, lang, settings }
 *   → 200 { status: "testing" | "live" | "paused", note? }   (anything else: not taken)
 */

export function engineConfigured(): boolean {
  return Boolean(process.env.BOT_ENGINE_URL && (process.env.BOT_ENGINE_SECRET ?? "").length >= 32);
}

export type EngineResult = { sent: false; reason: "not_configured" | "not_ready" } | { sent: true; taken: boolean };

const timeoutMs = 10_000;

/**
 * Sends one install's current settings to the engine and records its answer for that
 * revision (confirm_bot_engine: a newer save since then makes the answer stale).
 */
export async function sendSettings(install: Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision" | "status" | "settings" | "lang">): Promise<EngineResult> {
  if (!engineConfigured()) return { sent: false, reason: "not_configured" };
  if (install.status === "setup") return { sent: false, reason: "not_ready" };
  const admin = createAdminClient();
  if (!admin) return { sent: false, reason: "not_configured" };
  const base = (process.env.BOT_ENGINE_URL ?? "").replace(/\/$/, "");
  const token = signEngineToken(
    { ws: install.workspace_id, bot: install.bot, install: install.id, rev: install.revision, act: "settings" },
    process.env.BOT_ENGINE_SECRET ?? "",
  );
  try {
    const res = await fetch(`${base}/v1/installs/${encodeURIComponent(install.id)}/settings`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ workspace_id: install.workspace_id, bot: install.bot, revision: install.revision, lang: install.lang, settings: install.settings }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return { sent: true, taken: false };
    const body = (await res.json().catch(() => null)) as { status?: unknown; note?: unknown } | null;
    const status = body?.status;
    if (status !== "testing" && status !== "live" && status !== "paused") return { sent: true, taken: false };
    const note = typeof body?.note === "string" ? body.note.slice(0, 500) : null;
    const { data, error } = await admin.rpc("confirm_bot_engine", { p_install: install.id, p_revision: install.revision, p_status: status, p_note: note });
    return { sent: true, taken: !error && data === true };
  } catch {
    return { sent: true, taken: false };
  }
}
