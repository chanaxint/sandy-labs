import "server-only";
import type { BrandStore, LimitState } from "@/lib/agents/contracts";
import type { AgentStepRow, Database } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberContext } from "./context";
import { getLimitState } from "./limits";

type Json = Database["public"]["Tables"]["agent_steps"]["Insert"]["input"];

/** What approveStep needs on top of the BrandStore (lib/agents/contracts.ts ApproveStep). */
export type ApprovalStore = BrandStore & {
  getStep(stepId: string): Promise<AgentStepRow | null>;
  setStepStatus(stepId: string, status: AgentStepRow["status"], approvedBy: string | null): Promise<void>;
};

export type BrandStoreResult =
  | { ok: true; store: ApprovalStore }
  | { ok: false; error: "not_member" | "admin_missing" };

/** No allowance at all: used when a workspace has no limits row (fail closed). */
const noAllowance: LimitState = {
  monthlyTokenLimit: 0,
  monthlyCostLimitUsd: 0,
  dailyTaskLimit: 0,
  maxOpenTasks: 0,
  tokensThisMonth: 0,
  costThisMonthUsd: 0,
  tasksToday: 0,
  openTasks: 0,
};

/** Plain JSON for a jsonb column (drops functions, undefined, class instances). */
function toJson(value: unknown): Json {
  if (value === undefined) return null;
  return JSON.parse(JSON.stringify(value)) as Json;
}

/**
 * One workspace's data for the agents (lib/agents), bound to that workspace and to the
 * signed-in user `userId`. Membership is checked first (the visitor's own session must be
 * `userId` and a member); only then is the admin client used, and only for the writes the
 * browser may never make (agent tasks and steps, their status, usage, the team's memory,
 * the assistant thread). Reads go through the member's own client (RLS). Every query is
 * filtered by `workspace_id`.
 */
export async function brandStore(workspaceId: string, userId: string): Promise<BrandStoreResult> {
  const ctx = await memberContext(workspaceId);
  if (!ctx || ctx.user.id !== userId) return { ok: false, error: "not_member" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };
  const { supabase } = ctx;
  const ws = ctx.workspaceId;

  const store: ApprovalStore = {
    workspaceId: ws,

    async snapshot() {
      const [wsRes, subRes, memRes] = await Promise.all([
        supabase.from("workspaces").select("*").eq("id", ws).single(),
        supabase.from("subscriptions").select("services, status").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        supabase
          .from("brand_memory")
          .select("id, kind, title, body, source, approved_at, created_at")
          .eq("workspace_id", ws)
          .is("superseded_by", null)
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      if (wsRes.error || subRes.error || memRes.error) throw new Error("Could not read the brand");
      const sub = subRes.data;
      return {
        workspaceId: ws,
        brandName: wsRes.data.brand_name,
        needsName: wsRes.data.needs_name,
        sector: wsRes.data.sector,
        services: sub && sub.status !== "canceled" ? sub.services : [],
        memory: memRes.data ?? [],
      };
    },

    async limits() {
      return (await getLimitState(supabase, ws)) ?? noAllowance;
    },

    async createTask({ serviceId, goal, createdBy }) {
      const { data, error } = await admin
        .from("agent_tasks")
        .insert({ workspace_id: ws, service_id: serviceId, goal, status: "queued", created_by: createdBy })
        .select("*")
        .single();
      if (error) throw new Error("Could not create the task");
      return data;
    },

    async setTaskStatus(taskId, status) {
      const { error } = await admin
        .from("agent_tasks")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", taskId)
        .eq("workspace_id", ws);
      if (error) throw new Error("Could not update the task");
    },

    async addStep({ taskId, agent, input, output, status, needsApproval }) {
      // The task must belong to this workspace.
      const { data: task } = await admin.from("agent_tasks").select("id").eq("id", taskId).eq("workspace_id", ws).maybeSingle();
      if (!task) throw new Error("Unknown task");
      const { data, error } = await admin
        .from("agent_steps")
        .insert({ task_id: taskId, workspace_id: ws, agent, input: toJson(input), output: toJson(output), status, needs_approval: needsApproval })
        .select("*")
        .single();
      if (error) throw new Error("Could not add the step");
      return data;
    },

    async recordUsage(u) {
      const { error } = await admin.from("usage_events").insert({
        workspace_id: ws,
        task_id: u.taskId ?? null,
        step_id: u.stepId ?? null,
        provider: u.provider,
        model: u.model,
        input_tokens: Math.max(0, Math.round(u.inputTokens)),
        output_tokens: Math.max(0, Math.round(u.outputTokens)),
        cost_usd: Math.max(0, u.costUsd),
      });
      if (error) throw new Error("Could not record usage");
    },

    async addMemory({ kind, title, body, source, createdBy, approvedBy }) {
      const row = {
        workspace_id: ws,
        kind,
        title,
        body,
        source,
        created_by: createdBy,
        approved_by: approvedBy ?? null,
        approved_at: approvedBy ? new Date().toISOString() : null,
      };
      // The customer's own entries go through their client (RLS); the team's through the server.
      const client = source === "customer" ? supabase : admin;
      const { data, error } = await client.from("brand_memory").insert(row).select("*").single();
      if (error) throw new Error("Could not write to brand memory");
      return data;
    },

    async addAssistantMessage({ role, content, taskId, createdBy }) {
      const { error } = await admin
        .from("assistant_messages")
        .insert({ workspace_id: ws, role, content, task_id: taskId ?? null, created_by: role === "user" ? createdBy : null });
      if (error) throw new Error("Could not save the message");
    },

    async getStep(stepId) {
      const { data } = await supabase.from("agent_steps").select("*").eq("id", stepId).eq("workspace_id", ws).maybeSingle();
      return data ?? null;
    },

    async setStepStatus(stepId, status, approvedBy) {
      const patch: Database["public"]["Tables"]["agent_steps"]["Update"] = { status };
      if (approvedBy) {
        patch.approved_by = approvedBy;
        patch.approved_at = new Date().toISOString();
      }
      const { error } = await admin.from("agent_steps").update(patch).eq("id", stepId).eq("workspace_id", ws);
      if (error) throw new Error("Could not update the step");
    },
  };

  return { ok: true, store };
}
