import "server-only";
import { z } from "zod";
import type { ActionError } from "@/lib/account/copy";
import { businessBotIds, type BusinessBotId } from "@/lib/bots/ids";
import { engineConfigured, sendSettings } from "@/lib/bots/engine";
import { botsAllowed } from "./billing";
import { checkSetup } from "@/lib/bots/setup/check";
import type { BotInstallRow, BotInstallStatus } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberContext, type MemberContext } from "./context";

/**
 * Business bots in a workspace (db/migrations/0004, docs/business-bots-platform.md). Reads go
 * through the member's own client (RLS); a save is checked here with the form's own rules
 * (lib/bots/setup/check.ts), written by save_bot_install (admin client, after the membership
 * check, and the function checks membership again), then sent to the bot engine when it is
 * connected.
 */

export const botSetupsSchema = z.object({
  setups: z
    .array(z.object({ bot: z.enum(businessBotIds), answers: z.record(z.string().max(80), z.unknown()) }))
    .min(1)
    .max(businessBotIds.length),
  lang: z.enum(["en", "tr"]).default("en"),
});
export type BotSetupsInput = z.infer<typeof botSetupsSchema>;

export type SavedBot = {
  bot: BusinessBotId;
  status: BotInstallStatus;
  complete: boolean;
  missing: string[];
  wrong: string[];
  /** What happened with the bot engine for this save. */
  engine: "not_configured" | "not_ready" | "taken" | "not_taken";
};

export type BotInstallView = Pick<BotInstallRow, "id" | "bot" | "status" | "revision" | "engine_revision" | "engine_checked_at" | "updated_at" | "answers">;

/** The workspace's bots, read through RLS. */
export async function listBotInstalls(ctx: MemberContext): Promise<BotInstallView[]> {
  const { data, error } = await ctx.supabase
    .from("bot_installs")
    .select("id, bot, status, revision, engine_revision, engine_checked_at, updated_at, answers")
    .eq("workspace_id", ctx.workspaceId)
    .order("created_at", { ascending: true });
  if (error) throw new Error("Could not read bots");
  return (data ?? []) as BotInstallView[];
}

export async function saveBotSetups(workspaceId: string, input: BotSetupsInput): Promise<{ ok: true; bots: SavedBot[] } | { ok: false; error: ActionError }> {
  const ctx = await memberContext(workspaceId);
  if (!ctx) return { ok: false, error: "not_member" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };

  // The engine runs only the bots the brand's subscription opens (lib/data/billing.ts).
  const allowed = await botsAllowed(ctx);
  const bots: SavedBot[] = [];
  for (const { bot, answers } of input.setups) {
    const checked = checkSetup(bot, answers, input.lang);
    const { data, error } = await admin.rpc("save_bot_install", {
      p_user: ctx.user.id,
      p_workspace: ctx.workspaceId,
      p_bot: bot,
      p_answers: checked.answers,
      p_settings: checked.settings as never,
      p_complete: checked.complete,
      p_lang: input.lang,
    });
    if (error || !data) {
      // A bot the engine already runs can't be saved half-answered: said, not hidden.
      if (error?.code === "22023") return { ok: false, error: "invalid" };
      if (error?.code === "42501") return { ok: false, error: "not_member" };
      return { ok: false, error: "generic" };
    }
    const row = data as BotInstallRow;
    const sent = checked.complete && allowed.includes(bot) ? await sendSettings(row) : { sent: false as const, reason: "not_ready" as const };
    bots.push({
      bot,
      status: row.status,
      complete: checked.complete,
      missing: checked.missing,
      wrong: checked.wrong,
      engine: sent.sent ? (sent.taken ? "taken" : "not_taken") : sent.reason,
    });
  }
  return { ok: true, bots };
}

export { engineConfigured };
