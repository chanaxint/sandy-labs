import { PlanSummary } from "@/components/account/PlanSummary";
import { T } from "@/components/account/T";
import { UsageMeters } from "@/components/account/UsageMeters";
import { workspaceCopy } from "@/lib/account/copy";
import { getLimitState } from "@/lib/data/limits";
import { pageMember } from "@/lib/data/page";
import { getWorkspace } from "@/lib/data/workspaces";

/** Overview: the plan and its services (pending until billing opens), and this month's use. */
export default async function WorkspaceOverview({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await pageMember(params);
  if (!ctx) return null;
  const [ws, limits] = await Promise.all([getWorkspace(ctx.workspaceId), getLimitState(ctx.supabase, ctx.workspaceId)]);
  const c = workspaceCopy.overview;
  return (
    <div className="grid gap-14 md:grid-cols-12 md:gap-8">
      <section aria-labelledby="overview-plan" className="md:col-span-5">
        <h2 id="overview-plan" className="eyebrow">
          <T c={c.plan} />
        </h2>
        <div className="mt-5">
          <PlanSummary subscription={ws?.subscription ?? null} planHref={`/workspace/${ctx.workspaceId}/plan`} />
        </div>
      </section>
      <section aria-labelledby="overview-usage" className="md:col-span-6 md:col-start-7">
        <h2 id="overview-usage" className="eyebrow">
          <T c={c.usageTitle} />
        </h2>
        <p className="mt-4 mb-6 max-w-[32rem] leading-relaxed text-ink/75">
          <T c={c.usageNote} />
        </p>
        <UsageMeters limits={limits} />
      </section>
    </div>
  );
}
