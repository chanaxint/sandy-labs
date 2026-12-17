import "server-only";
import type { ActionError } from "@/lib/account/copy";
import { engineConfigured, sendSettings, setEngineState } from "@/lib/bots/engine";
import type { BusinessBotId } from "@/lib/bots/ids";
import type { BotInstallRow } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { botsAllowed, botsAllowedFor } from "./billing";
import type { MemberContext } from "./context";

/**
 * Whether a bot works for its brand (docs/business-bots-platform.md, "Connect, try, go live"):
 * the customer puts a tried bot to work, pauses it or resumes it; and the site pauses at the
 * engine every bot whose plan has ended (the trial over, a failed charge, a cancellation),
 * because the engine itself doesn't know the plan and the website chat would go on answering.
 * Only the engine's answer changes the status (setEngineState → confirm_bot_engine).
 */

type Install = Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision" | "engine_revision" | "engine_note" | "status">;
const columns = "id, workspace_id, bot, revision, engine_revision, engine_note, status";

export async function setBotRunning(
  ctx: MemberContext,
  bot: BusinessBotId,
  run: boolean,
): Promise<{ ok: true; status: "live" | "paused" } | { ok: false; error: ActionError }> {
  if (!engineConfigured()) return { ok: false, error: "engine_closed" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };
  const { data } = await admin.from("bot_installs").select(columns).eq("workspace_id", ctx.workspaceId).eq("bot", bot).maybeSingle();
  const install = data as Install | null;
  if (!install || install.status === "setup") return { ok: false, error: "not_set_up" };
  if (run) {
    if (install.status !== "testing" && install.status !== "paused") return { ok: false, error: "invalid" };
    // The engine must hold this very setup before it may work with it.
    if (install.engine_revision !== install.revision) return { ok: false, error: "not_tried" };
    if (!(await botsAllowed(ctx)).includes(bot)) return { ok: false, error: "plan_needed" };
  } else if (install.status !== "testing" && install.status !== "live") {
    return { ok: false, error: "invalid" };
  }
  const status = await setEngineState(install, run ? "test" : "pause");
  return status ? { ok: true, status } : { ok: false, error: "engine_down" };
}

/**
 * Pauses at the engine the brand's bots that are trying or working without a plan that holds
 * them. Returns how many were paused. Safe to call any time: it only ever pauses.
 */
export async function pauseWithoutAccess(workspaceId: string): Promise<number> {
  if (!engineConfigured()) return 0;
  const admin = createAdminClient();
  if (!admin) return 0;
  const allowed = await botsAllowedFor(workspaceId);
  if (!allowed) return 0;
  const { data } = await admin.from("bot_installs").select(columns).eq("workspace_id", workspaceId).in("status", ["testing", "live"]);
  let paused = 0;
  for (const install of (data ?? []) as Install[]) {
    if (allowed.includes(install.bot as BusinessBotId)) continue;
    if (await setEngineState(install, "pause")) paused++;
  }
  return paused;
}

/** The brands with a bot trying or working (for the sweep), at most `limit`. */
export async function workspacesWithRunningBots(limit = 500): Promise<string[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("bot_installs").select("workspace_id").in("status", ["testing", "live"]).limit(limit * 8);
  return [...new Set(((data ?? []) as { workspace_id: string }[]).map((r) => r.workspace_id))].slice(0, limit);
}

/**
 * Brings the engine's monthly limits for a brand in line with its plan now (the engine keeps
 * them per brand, from the last settings or start it was sent). Re-sends one install's own
 * settings at the revision the engine already holds: its status there doesn't change. Used
 * when a plan is opened, extended or ended by hand, and by the nightly sweep.
 */
export async function pushLimits(workspaceId: string): Promise<boolean> {
  if (!engineConfigured()) return false;
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin
    .from("bot_installs")
    .select("id, workspace_id, bot, revision, engine_revision, status, settings, lang")
    .eq("workspace_id", workspaceId)
    .in("status", ["testing", "live", "paused"])
    .limit(20);
  const install = ((data ?? []) as (Install & Pick<BotInstallRow, "settings" | "lang">)[]).find((i) => i.engine_revision === i.revision);
  if (!install) return false;
  const sent = await sendSettings(install);
  return sent.sent && sent.taken;
}
