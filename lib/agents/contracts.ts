/**
 * The contract between the agent system (lib/agents, lib/ai) and the app's data layer
 * (lib/data, Supabase). The agent code never touches the database directly: it gets a
 * `BrandStore` already bound to ONE workspace (membership checked by the caller), so it
 * cannot read or write another brand's data even by mistake.
 */
import type { AgentName, AgentStepRow, AgentTaskRow, BrandMemoryRow, MemoryKind } from "@/lib/db/types";
import type { ServiceId } from "@/lib/ecosystem/services";

export type BrandSnapshot = {
  workspaceId: string;
  brandName: string | null;
  needsName: boolean;
  sector: string | null;
  /** Services the workspace's subscription covers (pending or active). */
  services: ServiceId[];
  /** Current (not superseded) memory, newest first. */
  memory: Pick<BrandMemoryRow, "id" | "kind" | "title" | "body" | "source" | "approved_at" | "created_at">[];
};

export type UsageRecord = {
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  taskId?: string | null;
  stepId?: string | null;
};

export type LimitState = {
  monthlyTokenLimit: number;
  monthlyCostLimitUsd: number;
  dailyTaskLimit: number;
  maxOpenTasks: number;
  tokensThisMonth: number;
  costThisMonthUsd: number;
  tasksToday: number;
  openTasks: number;
};

/** One workspace's data, for the agents. Implemented in lib/data (server only). */
export interface BrandStore {
  readonly workspaceId: string;
  snapshot(): Promise<BrandSnapshot>;
  limits(): Promise<LimitState>;
  createTask(input: { serviceId: ServiceId; goal: string; createdBy: string }): Promise<AgentTaskRow>;
  setTaskStatus(taskId: string, status: AgentTaskRow["status"]): Promise<void>;
  addStep(input: { taskId: string; agent: AgentName; input: unknown; output: unknown; status: AgentStepRow["status"]; needsApproval: boolean }): Promise<AgentStepRow>;
  recordUsage(usage: UsageRecord): Promise<void>;
  addMemory(input: { kind: MemoryKind; title: string; body: string; source: "customer" | "agent" | "team"; createdBy: string | null; approvedBy?: string | null }): Promise<BrandMemoryRow>;
  addAssistantMessage(input: { role: "user" | "assistant"; content: string; taskId?: string | null; createdBy: string | null }): Promise<void>;
}

/** What the central Sandy assistant returns for one customer message. */
export type AssistantTurnResult =
  | {
      status: "ok";
      reply: string;
      /** The specialist the request went to, if it became a task. */
      routedTo: ServiceId | null;
      taskId: string | null;
      /** A step waiting for the customer's approval (its output is a proposal, not yet brand memory). */
      awaitingApprovalStepId: string | null;
    }
  | { status: "not_configured"; reply: string }
  | { status: "limit_reached"; reply: string; limit: "tokens" | "cost" | "daily_tasks" | "open_tasks" }
  | { status: "service_not_included"; reply: string; serviceId: ServiceId }
  | { status: "error"; reply: string };

/**
 * Implemented in lib/agents/assistant.ts:
 *   runAssistantTurn(store, { message, userId, lang }) → AssistantTurnResult
 *   approveStep(store, { stepId, userId, approve }) → { status: "ok" } | { status: "error"; reply: string }
 * Approving a step writes its outcome to brand memory as a decision (source "agent",
 * approved by the customer); rejecting leaves memory untouched.
 */
export type RunAssistantTurn = (store: BrandStore, input: { message: string; userId: string; lang: "en" | "tr" }) => Promise<AssistantTurnResult>;
export type ApproveStep = (
  store: BrandStore & { getStep(stepId: string): Promise<AgentStepRow | null>; setStepStatus(stepId: string, status: AgentStepRow["status"], approvedBy: string | null): Promise<void> },
  input: { stepId: string; userId: string; approve: boolean; lang: "en" | "tr" },
) => Promise<{ status: "ok" } | { status: "error"; reply: string }>;
