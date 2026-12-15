import { notFound } from "next/navigation";
import { AssistantConnect } from "@/components/bots/AssistantConnect";
import { FileDesk, type FileBot } from "@/components/bots/FileDesk";
import { OrderDesk } from "@/components/bots/OrderDesk";
import { engineConfigured, getChannels } from "@/lib/bots/engine";
import { fileDeskCopy } from "@/lib/bots/documents/copy";
import { isBusinessBotId } from "@/lib/bots/ids";
import { deskState, getInstall, listDocuments, sendWaiting } from "@/lib/data/botDocuments";
import { pageMember } from "@/lib/data/page";

/**
 * A bot's connect page (docs/business-bots-platform.md, "Connections"): the customer
 * assistant's website code and chat link, or the files the other bots work from. The invoice
 * reader has its own desk (../invoices). Everything as it really stands with the bot engine.
 */
export default async function BotConnectPage({ params }: { params: Promise<{ id: string; bot: string }> }) {
  const { bot } = await params;
  if (!isBusinessBotId(bot) || bot === "invoices") notFound();
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const install = await getInstall(ctx, bot);
  const state = deskState(install);
  if (bot === "assistant") {
    const channels = install ? await getChannels({ ...install, workspace_id: ctx.workspaceId }) : null;
    // The inbox lives on the engine: shown once the engine has taken the assistant (testing, live or paused).
    const inbox = engineConfigured() && Boolean(install && ["testing", "live", "paused"].includes(install.status));
    return <AssistantConnect workspaceId={ctx.workspaceId} state={state} channels={channels} inbox={inbox} />;
  }
  if (bot === "orders") {
    if (install) await sendWaiting(ctx, bot);
    const documents = install ? await listDocuments(ctx, bot) : [];
    return <OrderDesk workspaceId={ctx.workspaceId} state={state} documents={documents} />;
  }
  if (!(bot in fileDeskCopy)) notFound();
  if (install) await sendWaiting(ctx, bot);
  const documents = install ? await listDocuments(ctx, bot) : [];
  return <FileDesk workspaceId={ctx.workspaceId} bot={bot as FileBot} state={state} documents={documents} />;
}
