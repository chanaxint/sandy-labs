import "server-only";
import type { AgentStepRow, AgentTaskRow, AssistantMessageRow, BrandMemoryRow } from "@/lib/db/types";
import type { MemberContext } from "./context";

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
