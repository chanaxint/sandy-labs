import "server-only";
import type { ActionError } from "@/lib/account/copy";
import { engineConfigured, getInbox, markInbox } from "@/lib/bots/engine";
import type { Inbox } from "@/lib/bots/inbox";
import type { BotInstallRow } from "@/lib/db/types";
import { getInstall } from "./botDocuments";
import type { MemberContext } from "./context";

/**
 * The customer assistant's inbox for a brand's members: what the website chat took (requests,
 * handovers to a person), read from the bot engine, where it is kept. Members only (the
 * membership is checked before this is called). The plan doesn't gate it: what visitors
 * already left is the business's, plan or no plan.
 */

type Fail = { ok: false; error: ActionError };

async function assistantOf(ctx: MemberContext): Promise<Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision"> | Fail> {
  if (!engineConfigured()) return { ok: false, error: "engine_closed" };
  const install = await getInstall(ctx, "assistant");
  if (!install || install.status === "setup" || install.status === "ready") return { ok: false, error: "not_set_up" };
  return { ...install, workspace_id: ctx.workspaceId };
}

export async function readAssistantInbox(ctx: MemberContext, show: "new" | "all", before: number | null): Promise<{ ok: true; inbox: Inbox } | Fail> {
  const install = await assistantOf(ctx);
  if ("ok" in install) return install;
  const inbox = await getInbox(install, show, before);
  return inbox ? { ok: true, inbox } : { ok: false, error: "engine_down" };
}

export async function markAssistantRequest(ctx: MemberContext, requestId: number, status: "new" | "done"): Promise<{ ok: true } | Fail> {
  const install = await assistantOf(ctx);
  if ("ok" in install) return install;
  const done = await markInbox(install, requestId, status);
  if (done === "missing") return { ok: false, error: "invalid" };
  return done === "ok" ? { ok: true } : { ok: false, error: "engine_down" };
}
