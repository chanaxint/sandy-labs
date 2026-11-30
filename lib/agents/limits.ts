/**
 * Per-workspace spending guards, checked before every model call. Pure: the caller passes
 * the current `LimitState` (from `BrandStore.limits()`).
 *
 * - "message": the month's token and cost budgets must not be used up.
 * - "task": the same, plus today's task count and the number of open tasks.
 *
 * Calls whose price is unknown are recorded at cost 0 (lib/ai/pricing.ts), so for those
 * models the monthly token cap is the limit that holds.
 */
import type { LimitState } from "./contracts";

export type LimitName = "tokens" | "cost" | "daily_tasks" | "open_tasks";
export type LimitCheck = { ok: true } | { ok: false; limit: LimitName };

export function checkLimits(state: LimitState, kind: "message" | "task"): LimitCheck {
  if (state.tokensThisMonth >= state.monthlyTokenLimit) return { ok: false, limit: "tokens" };
  if (state.costThisMonthUsd >= state.monthlyCostLimitUsd) return { ok: false, limit: "cost" };
  if (kind === "task") {
    if (state.tasksToday >= state.dailyTaskLimit) return { ok: false, limit: "daily_tasks" };
    if (state.openTasks >= state.maxOpenTasks) return { ok: false, limit: "open_tasks" };
  }
  return { ok: true };
}
