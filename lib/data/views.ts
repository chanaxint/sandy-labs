import "server-only";
import type { AgentName, AgentStepRow, AgentTaskRow, AssistantMessageRow, BrandMemoryRow, DeliverableRow } from "@/lib/db/types";
import type { ServiceId } from "@/lib/ecosystem/services";
import type { MemberContext, UserClient } from "./context";
import { failStaleTasks } from "./limits";

/**
 * What the workspace's sections show, read through the member's own client (RLS) and
 * always filtered by the workspace. Each takes a `MemberContext`, so membership has been
 * checked before any of them runs.
 */

export type Proposal = Pick<AgentStepRow, "id" | "agent" | "output" | "created_at"> & { goal: string | null };

export async function getAssistantView({ supabase, workspaceId }: MemberContext): Promise<{ messages: AssistantMessageRow[]; proposals: Proposal[] }> {
  const [msgRes, stepRes] = await Promise.all([
    supabase.from("assistant_messages").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(60),
    supabase
      .from("agent_steps")
      .select("id, agent, output, created_at, task_id")
      .eq("workspace_id", workspaceId)
      .eq("status", "awaiting_approval")
      .eq("needs_approval", true)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  if (msgRes.error || stepRes.error) throw new Error("Could not read the assistant thread");
  const steps = stepRes.data ?? [];
  const taskIds = [...new Set(steps.map((s) => s.task_id))];
  const goals = new Map<string, string>();
  if (taskIds.length) {
    const { data } = await supabase.from("agent_tasks").select("id, goal").eq("workspace_id", workspaceId).in("id", taskIds);
    for (const t of data ?? []) goals.set(t.id, t.goal);
  }
  return {
    // Oldest first, as a thread reads.
    messages: (msgRes.data ?? []).reverse(),
    proposals: steps.map((s) => ({ id: s.id, agent: s.agent, output: s.output, created_at: s.created_at, goal: goals.get(s.task_id) ?? null })),
  };
}

export async function getMemory({ supabase, workspaceId }: MemberContext): Promise<BrandMemoryRow[]> {
  const { data, error } = await supabase
    .from("brand_memory")
    .select("*")
    .eq("workspace_id", workspaceId)
    .is("superseded_by", null)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error("Could not read brand memory");
  return data ?? [];
}

export type TaskWithSteps = AgentTaskRow & { steps: AgentStepRow[] };

export async function getTasks({ supabase, workspaceId }: MemberContext): Promise<TaskWithSteps[]> {
  await failStaleTasks(workspaceId);
  const { data: tasks, error } = await supabase.from("agent_tasks").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error("Could not read tasks");
  if (!tasks?.length) return [];
  const { data: steps, error: stepError } = await supabase
    .from("agent_steps")
    .select("*")
    .eq("workspace_id", workspaceId)
    .in(
      "task_id",
      tasks.map((t) => t.id),
    )
    .order("created_at", { ascending: true });
  if (stepError) throw new Error("Could not read steps");
  return tasks.map((t) => ({ ...t, steps: (steps ?? []).filter((s) => s.task_id === t.id) }));
}

/** Proposals awaiting the customer's approval, newest first; one team's only when `agent` is given. */
export async function listProposals({ supabase, workspaceId }: MemberContext, agent?: AgentName): Promise<Proposal[]> {
  let query = supabase
    .from("agent_steps")
    .select("id, agent, output, created_at, task_id")
    .eq("workspace_id", workspaceId)
    .eq("status", "awaiting_approval")
    .eq("needs_approval", true);
  if (agent) query = query.eq("agent", agent);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error("Could not read proposals");
  const steps = data ?? [];
  const taskIds = [...new Set(steps.map((s) => s.task_id))];
  const goals = new Map<string, string>();
  if (taskIds.length) {
    const { data: tasks } = await supabase.from("agent_tasks").select("id, goal").eq("workspace_id", workspaceId).in("id", taskIds);
    for (const t of tasks ?? []) goals.set(t.id, t.goal);
  }
  return steps.map((s) => ({ id: s.id, agent: s.agent, output: s.output, created_at: s.created_at, goal: goals.get(s.task_id) ?? null }));
}

export type DeliverableView = Pick<DeliverableRow, "id" | "kind" | "title" | "content" | "status" | "created_at" | "task_id"> & { service_id: ServiceId | null };

/** The workspace's approved (or published) deliverables, newest first, each with the team it came from. */
export async function getDeliverables({ supabase, workspaceId }: MemberContext, serviceId?: ServiceId): Promise<DeliverableView[]> {
  const { data, error } = await supabase
    .from("deliverables")
    .select("id, kind, title, content, status, created_at, task_id")
    .eq("workspace_id", workspaceId)
    .in("status", ["approved", "published"])
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error("Could not read deliverables");
  const rows = data ?? [];
  const taskIds = [...new Set(rows.map((d) => d.task_id).filter((id): id is string => Boolean(id)))];
  const services = new Map<string, ServiceId>();
  if (taskIds.length) {
    const { data: tasks } = await supabase.from("agent_tasks").select("id, service_id").eq("workspace_id", workspaceId).in("id", taskIds);
    for (const t of tasks ?? []) services.set(t.id, t.service_id);
  }
  const list = rows.map((d) => ({ ...d, service_id: d.task_id ? (services.get(d.task_id) ?? null) : null }));
  return serviceId ? list.filter((d) => d.service_id === serviceId) : list;
}

/**
 * For the dashboard: per workspace, how many proposals wait for approval and how many tasks
 * failed. Read through the visitor's own client (RLS: only their workspaces), filtered by
 * the ids of the workspaces they are a member of.
 */
export async function workspaceSignals(supabase: UserClient, workspaceIds: string[]): Promise<Map<string, { approvals: number; failed: number }>> {
  const out = new Map(workspaceIds.map((id) => [id, { approvals: 0, failed: 0 }]));
  if (!workspaceIds.length) return out;
  const [steps, tasks] = await Promise.all([
    supabase.from("agent_steps").select("workspace_id").in("workspace_id", workspaceIds).eq("status", "awaiting_approval").eq("needs_approval", true).limit(2000),
    supabase.from("agent_tasks").select("workspace_id").in("workspace_id", workspaceIds).eq("status", "failed").limit(2000),
  ]);
  for (const s of steps.data ?? []) {
    const o = out.get(s.workspace_id);
    if (o) o.approvals += 1;
  }
  for (const t of tasks.data ?? []) {
    const o = out.get(t.workspace_id);
    if (o) o.failed += 1;
  }
  return out;
}
