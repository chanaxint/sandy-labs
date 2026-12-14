import "server-only";
import type { ActionError } from "@/lib/account/copy";
import { askKnowledge, engineConfigured, type KnowledgeAnswer } from "@/lib/bots/engine";
import { botsAllowed } from "./billing";
import { getInstall } from "./botDocuments";
import type { MemberContext } from "./context";

type Fail = { ok: false; error: ActionError };

/**
 * A member's question to the brand's knowledge assistant, answered by the bot engine from the
 * documents uploaded on its page (lib/bots/engine.ts askKnowledge). Only while the plan covers
 * the bot and the engine runs it.
 */
export async function askKnowledgeBot(ctx: MemberContext, question: string, lang: "en" | "tr"): Promise<{ ok: true; answer: KnowledgeAnswer } | Fail> {
  if (!engineConfigured()) return { ok: false, error: "engine_closed" };
  const install = await getInstall(ctx, "knowledge");
  if (!install || install.status === "setup" || install.status === "ready") return { ok: false, error: "not_set_up" };
  if (!(await botsAllowed(ctx)).includes("knowledge")) return { ok: false, error: "plan_needed" };
  const got = await askKnowledge({ ...install, workspace_id: ctx.workspaceId }, question, lang);
  if (got.ok) return got;
  if (got.reason === "not_running") return { ok: false, error: "not_tried" };
  if (got.reason === "over_limit") return { ok: false, error: "monthly_limit" };
  if (got.reason === "ai_off") return { ok: false, error: "engine_closed" };
  return { ok: false, error: "engine_down" };
}
