import { InvoiceDesk, type DeskState } from "@/components/bots/InvoiceDesk";
import { engineConfigured } from "@/lib/bots/engine";
import { getInstall, listDocuments, sendWaiting } from "@/lib/data/botDocuments";
import { pageMember } from "@/lib/data/page";

/**
 * The invoices desk (docs/business-bots-platform.md, "The invoices desk"): invoices uploaded
 * here are read by the invoice reader; until the bot engine runs it, they wait, said plainly.
 */
export default async function InvoicesPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const install = await getInstall(ctx, "invoices");
  // Invoices that waited for the engine go to it as soon as it runs the bot.
  if (install) await sendWaiting(ctx, "invoices");
  const documents = install ? await listDocuments(ctx, "invoices") : [];
  const state: DeskState = !install
    ? "not_set_up"
    : !engineConfigured()
      ? "engine_off"
      : install.status === "testing" || install.status === "live"
        ? "live"
        : "not_live";
  return <InvoiceDesk workspaceId={ctx.workspaceId} state={state} documents={documents} />;
}
