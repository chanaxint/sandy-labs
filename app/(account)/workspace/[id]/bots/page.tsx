import { BotPlan } from "@/components/billing/BotPlan";
import { WorkspaceBots } from "@/components/bots/WorkspaceBots";
import { offers } from "@/lib/billing/catalog";
import { standing } from "@/lib/billing/status";
import { forSale, getBotSubscription, refreshIfStale, trialAvailable } from "@/lib/data/billing";
import { engineConfigured, listBotInstalls } from "@/lib/data/bots";
import { pauseWithoutAccess } from "@/lib/data/botRunning";
import { pageMember } from "@/lib/data/page";

/**
 * Bots: the brand's plan (free trial, subscription), then its business bots, each on its way
 * (set up → connect → try → live) as it really stands (db/migrations/0004, 0006); the other
 * bots to add; setups left on this device.
 */
export default async function BotsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ billing?: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  let sub = await getBotSubscription(ctx);
  // A missed iyzico notification is caught here: a paid subscription unchecked for an hour is read again.
  if (await refreshIfStale(sub)) sub = await getBotSubscription(ctx);
  // Bots whose plan ended are paused at the engine before the page shows them.
  await pauseWithoutAccess(ctx.workspaceId);
  const [installs, canTrial] = await Promise.all([listBotInstalls(ctx), trialAvailable(ctx)]);
  const billing = (await searchParams).billing;
  return (
    <WorkspaceBots
      workspaceId={ctx.workspaceId}
      engine={engineConfigured()}
      plan={
        <BotPlan
          workspaceId={ctx.workspaceId}
          standing={standing(sub)}
          offerId={sub?.offer ?? null}
          offers={offers.map((o) => ({ ...o, forSale: forSale(o.id) }))}
          trialAvailable={canTrial}
          owner={ctx.role === "owner"}
          notice={billing === "done" || billing === "failed" || billing === "card" ? billing : null}
          paidBefore={sub?.provider === "iyzico"}
        />
      }
      installs={installs.map((i) => ({
        bot: i.bot,
        status: i.status,
        pending: i.engine_revision !== null && i.engine_revision < i.revision,
        updatedAt: i.updated_at,
      }))}
    />
  );
}
