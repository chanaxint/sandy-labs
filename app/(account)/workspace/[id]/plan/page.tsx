import { PlanPicker } from "@/components/account/PlanPicker";
import { pageMember } from "@/lib/data/page";
import { currentSubscription } from "@/lib/data/workspaces";

/** Plan: a bundle, one service or a custom set; pending until billing opens at launch. */
export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const sub = await currentSubscription(ctx.supabase, ctx.workspaceId);
  return <PlanPicker workspaceId={ctx.workspaceId} subscription={sub ? { plan_id: sub.plan_id, services: sub.services, status: sub.status } : null} />;
}
