import "server-only";
import type { LimitState } from "@/lib/agents/contracts";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserClient } from "./context";

const openStatuses = ["queued", "running", "awaiting_approval"] as const;

function startOfMonthUtc(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}
function startOfDayUtc(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

/**
 * Marks the workspace's running tasks that stopped moving (over 10 minutes: the request
 * that ran them died) as failed, so they no longer hold open-task slots or show as
 * running. Server only (rpc fail_stale_tasks, admin client); the caller has already
 * checked membership. Best effort: a failure here never blocks the read that follows.
 */
export async function failStaleTasks(workspaceId: string): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  await admin.rpc("fail_stale_tasks", { p_workspace: workspaceId });
}

/**
 * A workspace's limits and what it has used (this calendar month, today; UTC), read
 * through the member's own client (RLS). Null when the workspace has no limits row: the
 * caller decides (the assistant treats it as no allowance; the overview says so).
 * The caller has already checked membership. Stale running tasks are failed first.
 */
export async function getLimitState(supabase: UserClient, workspaceId: string): Promise<LimitState | null> {
  await failStaleTasks(workspaceId);
  const [limitsRes, usageRes, todayRes, openRes] = await Promise.all([
    supabase.from("workspace_limits").select("*").eq("workspace_id", workspaceId).maybeSingle(),
    supabase.from("usage_events").select("input_tokens, output_tokens, cost_usd").eq("workspace_id", workspaceId).gte("created_at", startOfMonthUtc()).limit(50_000),
    supabase.from("agent_tasks").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId).gte("created_at", startOfDayUtc()),
    supabase.from("agent_tasks").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId).in("status", [...openStatuses]),
  ]);
  if (limitsRes.error || usageRes.error || todayRes.error || openRes.error) throw new Error("Could not read workspace limits");
  const limits = limitsRes.data;
  if (!limits) return null;
  let tokens = 0;
  let cost = 0;
  for (const u of usageRes.data ?? []) {
    tokens += (u.input_tokens ?? 0) + (u.output_tokens ?? 0);
    cost += Number(u.cost_usd ?? 0);
  }
  return {
    monthlyTokenLimit: limits.monthly_token_limit,
    monthlyCostLimitUsd: Number(limits.monthly_cost_limit_usd),
    dailyTaskLimit: limits.daily_task_limit,
    maxOpenTasks: limits.max_open_tasks,
    tokensThisMonth: tokens,
    costThisMonthUsd: Math.round(cost * 10_000) / 10_000,
    tasksToday: todayRes.count ?? 0,
    openTasks: openRes.count ?? 0,
  };
}
