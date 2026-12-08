import { PlanPicker } from "@/components/account/PlanPicker";
import { SubscriptionStatus } from "@/components/account/SubscriptionStatus";
import { pendingAccess, servicesWithAccess } from "@/lib/data/access";
import { pageMember } from "@/lib/data/page";
import { currentSubscription } from "@/lib/data/workspaces";

/**
 * Plan: the current subscription (pending until billing opens at launch), the teams it
 * opens, and the choice of a bundle, one service or a custom set. No price, no checkout.
 */
export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const sub = await currentSubscription(ctx.supabase, ctx.workspaceId);
  return (
    <div className="grid gap-14 md:gap-16">
      <SubscriptionStatus workspaceId={ctx.workspaceId} subscription={sub} openServices={servicesWithAccess(sub)} previewOff={pendingAccess() === "none"} />
      <div id="plan-change" className="scroll-mt-28 border-t border-line pt-12 md:pt-14">
        <PlanPicker workspaceId={ctx.workspaceId} subscription={sub ? { plan_id: sub.plan_id, services: sub.services, status: sub.status } : null} />
      </div>
    </div>
  );
}
