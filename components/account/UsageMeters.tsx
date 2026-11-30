"use client";

import { LNumber } from "@/components/account/T";
import type { LimitState } from "@/lib/agents/contracts";
import { workspaceCopy } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";

function Meter({ label, used, limit, usd = false }: { label: Localized; used: number; limit: number; usd?: boolean }) {
  const { lang } = useLang();
  const share = limit > 0 ? Math.min(1, used / limit) : 1;
  return (
    <div className="border-t border-line pt-4">
      <dt className="text-[0.85rem] text-stone">{label[lang]}</dt>
      <dd className="mt-1">
        <span className="font-serif text-[1.5rem]">
          <LNumber value={used} usd={usd} />
        </span>
        <span className="text-stone">
          {" "}
          {workspaceCopy.overview.of[lang]} <LNumber value={limit} usd={usd} />
        </span>
        <span aria-hidden className="mt-3 block h-[3px] w-full overflow-hidden rounded-full bg-line">
          <span className={`block h-full origin-left ${share >= 1 ? "bg-[#9a3b2e]" : "bg-ink"}`} style={{ transform: `scaleX(${share})` }} />
        </span>
      </dd>
    </div>
  );
}

/** This month's use against the workspace's limits (real figures from usage_events and agent_tasks). */
export function UsageMeters({ limits }: { limits: LimitState | null }) {
  const { lang } = useLang();
  const c = workspaceCopy.overview;
  if (!limits) return <p className="text-stone">{c.noLimits[lang]}</p>;
  return (
    <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      <Meter label={c.tokens} used={limits.tokensThisMonth} limit={limits.monthlyTokenLimit} />
      <Meter label={c.cost} used={limits.costThisMonthUsd} limit={limits.monthlyCostLimitUsd} usd />
      <Meter label={c.tasksToday} used={limits.tasksToday} limit={limits.dailyTaskLimit} />
      <Meter label={c.openTasks} used={limits.openTasks} limit={limits.maxOpenTasks} />
    </dl>
  );
}
