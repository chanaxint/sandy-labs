/**
 * TEST DOUBLE: an in-memory BrandStore for one workspace, with the extra methods
 * `approveStep` needs. Reservations behave like the database's: open ones count against
 * the monthly allowance, and a reservation that would overshoot it is refused. Several stores can share one `MemoryDatabase` to test that a store
 * never reaches another workspace's rows.
 */
import type { BrandSnapshot, BrandStore, LimitState, UsageRecord } from "@/lib/agents/contracts";
import type { AgentStepRow, AgentTaskRow, AssistantMessageRow, BrandMemoryRow, DeliverableRow } from "@/lib/db/types";
import type { ServiceId } from "@/lib/ecosystem/services";

export class MemoryDatabase {
  tasks: AgentTaskRow[] = [];
  steps: AgentStepRow[] = [];
  memory: BrandMemoryRow[] = [];
  messages: AssistantMessageRow[] = [];
  usage: (UsageRecord & { workspaceId: string })[] = [];
  deliverables: DeliverableRow[] = [];
  reservations: { id: string; workspaceId: string; tokens: number; costUsd: number; state: "open" | "settled" | "released" }[] = [];
  private seq = 0;
  id(prefix: string): string {
    this.seq += 1;
    return `${prefix}_${this.seq}`;
  }
}

export const defaultLimits: LimitState = {
  monthlyTokenLimit: 1_000_000,
  monthlyCostLimitUsd: 50,
  dailyTaskLimit: 10,
  maxOpenTasks: 3,
  tokensThisMonth: 0,
  costThisMonthUsd: 0,
  tasksToday: 0,
  openTasks: 0,
};

export type MemoryStoreOptions = {
  workspaceId?: string;
  brandName?: string | null;
  sector?: string | null;
  services?: ServiceId[];
  limits?: Partial<LimitState>;
  db?: MemoryDatabase;
};

const now = () => new Date().toISOString();

export class MemoryBrandStore implements BrandStore {
  readonly workspaceId: string;
  readonly db: MemoryDatabase;
  brandName: string | null;
  sector: string | null;
  services: ServiceId[];
  limitOverrides: Partial<LimitState>;

  constructor(options: MemoryStoreOptions = {}) {
    this.workspaceId = options.workspaceId ?? "ws_a";
    this.db = options.db ?? new MemoryDatabase();
    this.brandName = options.brandName === undefined ? "Atlas Coffee" : options.brandName;
    this.sector = options.sector === undefined ? "Specialty coffee" : options.sector;
    this.services = options.services ?? ["presence", "sites"];
    this.limitOverrides = options.limits ?? {};
  }

  get myMemory() {
    return this.db.memory.filter((m) => m.workspace_id === this.workspaceId);
  }

  async snapshot(): Promise<BrandSnapshot> {
    return {
      workspaceId: this.workspaceId,
      brandName: this.brandName,
      needsName: this.brandName === null,
      sector: this.sector,
      services: this.services,
      memory: this.myMemory
        .filter((m) => m.superseded_by === null)
        .reverse()
        .map(({ id, kind, title, body, source, approved_at, created_at }) => ({ id, kind, title, body, source, approved_at, created_at })),
    };
  }

  get openReservations() {
    return this.db.reservations.filter((r) => r.workspaceId === this.workspaceId && r.state === "open");
  }

  async limits(): Promise<LimitState> {
    const mine = this.db.usage.filter((u) => u.workspaceId === this.workspaceId);
    const open = this.openReservations;
    const tasks = this.db.tasks.filter((t) => t.workspace_id === this.workspaceId);
    return {
      ...defaultLimits,
      tokensThisMonth: mine.reduce((n, u) => n + u.inputTokens + u.outputTokens, 0) + open.reduce((n, r) => n + r.tokens, 0),
      costThisMonthUsd: mine.reduce((n, u) => n + u.costUsd, 0) + open.reduce((n, r) => n + r.costUsd, 0),
      tasksToday: tasks.length,
      openTasks: tasks.filter((t) => ["queued", "running", "awaiting_approval"].includes(t.status)).length,
      ...this.limitOverrides,
    };
  }

  async createTask(input: { serviceId: ServiceId; goal: string; createdBy: string }): Promise<AgentTaskRow> {
    const row: AgentTaskRow = {
      id: this.db.id("task"),
      workspace_id: this.workspaceId,
      service_id: input.serviceId,
      goal: input.goal,
      status: "queued",
      created_by: input.createdBy,
      created_at: now(),
      updated_at: now(),
    };
    this.db.tasks.push(row);
    return row;
  }

  async setTaskStatus(taskId: string, status: AgentTaskRow["status"]): Promise<void> {
    const task = this.db.tasks.find((t) => t.id === taskId && t.workspace_id === this.workspaceId);
    if (!task) throw new Error("task not found");
    task.status = status;
    task.updated_at = now();
  }

  async addStep(input: Parameters<BrandStore["addStep"]>[0]): Promise<AgentStepRow> {
    if (!this.db.tasks.some((t) => t.id === input.taskId && t.workspace_id === this.workspaceId)) throw new Error("task not found");
    const row: AgentStepRow = {
      id: this.db.id("step"),
      task_id: input.taskId,
      workspace_id: this.workspaceId,
      agent: input.agent,
      status: input.status,
      input: JSON.parse(JSON.stringify(input.input ?? null)),
      output: JSON.parse(JSON.stringify(input.output ?? null)),
      needs_approval: input.needsApproval,
      approved_by: null,
      approved_at: null,
      created_at: now(),
    };
    this.db.steps.push(row);
    return row;
  }

  async recordUsage(usage: UsageRecord): Promise<void> {
    this.db.usage.push({ ...usage, workspaceId: this.workspaceId });
  }

  async addMemory(input: Parameters<BrandStore["addMemory"]>[0]): Promise<BrandMemoryRow> {
    const row: BrandMemoryRow = {
      id: this.db.id("mem"),
      workspace_id: this.workspaceId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      source: input.source,
      created_by: input.createdBy,
      approved_by: input.approvedBy ?? null,
      approved_at: input.approvedBy ? now() : null,
      superseded_by: null,
      created_at: now(),
    };
    this.db.memory.push(row);
    return row;
  }

  async addAssistantMessage(input: Parameters<BrandStore["addAssistantMessage"]>[0]): Promise<void> {
    this.db.messages.push({
      id: this.db.id("msg"),
      workspace_id: this.workspaceId,
      role: input.role,
      content: input.content,
      task_id: input.taskId ?? null,
      created_by: input.createdBy,
      created_at: now(),
    });
  }

  async getStep(stepId: string): Promise<AgentStepRow | null> {
    return this.db.steps.find((s) => s.id === stepId && s.workspace_id === this.workspaceId) ?? null;
  }

  async setStepStatus(stepId: string, status: AgentStepRow["status"], approvedBy: string | null): Promise<void> {
    const step = this.db.steps.find((s) => s.id === stepId && s.workspace_id === this.workspaceId);
    if (!step) throw new Error("step not found");
    step.status = status;
    step.approved_by = approvedBy;
    step.approved_at = approvedBy ? now() : null;
  }

  async recentMessages(limit: number) {
    return this.db.messages
      .filter((m) => m.workspace_id === this.workspaceId)
      .slice(-limit)
      .map((m) => ({ role: m.role, content: m.content, createdAt: m.created_at }));
  }

  async reserveUsage(estimate: { tokens: number; costUsd: number }) {
    const state = await this.limits(); // includes open reservations
    if (state.tokensThisMonth + estimate.tokens > state.monthlyTokenLimit) return { ok: false as const, limit: "tokens" as const };
    if (state.costThisMonthUsd + estimate.costUsd > state.monthlyCostLimitUsd) return { ok: false as const, limit: "cost" as const };
    const id = this.db.id("res");
    this.db.reservations.push({ id, workspaceId: this.workspaceId, ...estimate, state: "open" });
    return { ok: true as const, reservationId: id };
  }

  private reservation(id: string) {
    const r = this.db.reservations.find((x) => x.id === id && x.workspaceId === this.workspaceId);
    if (!r) throw new Error("reservation not found");
    if (r.state !== "open") throw new Error(`reservation already ${r.state}`);
    return r;
  }

  async settleUsage(reservationId: string, actual: UsageRecord): Promise<void> {
    this.reservation(reservationId).state = "settled";
    await this.recordUsage(actual);
  }

  async releaseUsage(reservationId: string): Promise<void> {
    this.reservation(reservationId).state = "released";
  }

  async getTask(taskId: string): Promise<AgentTaskRow | null> {
    return this.db.tasks.find((t) => t.id === taskId && t.workspace_id === this.workspaceId) ?? null;
  }

  async transitionTaskStatus(taskId: string, from: AgentTaskRow["status"], to: AgentTaskRow["status"]): Promise<boolean> {
    const task = this.db.tasks.find((t) => t.id === taskId && t.workspace_id === this.workspaceId);
    if (!task || task.status !== from) return false;
    task.status = to;
    task.updated_at = now();
    return true;
  }

  async listTaskSteps(taskId: string): Promise<AgentStepRow[]> {
    return this.db.steps.filter((s) => s.task_id === taskId && s.workspace_id === this.workspaceId);
  }

  async addDeliverable(input: { taskId: string; kind: string; title: string; content: unknown }): Promise<void> {
    this.db.deliverables.push({
      id: this.db.id("dlv"),
      workspace_id: this.workspaceId,
      task_id: input.taskId,
      kind: input.kind,
      title: input.title,
      content: JSON.parse(JSON.stringify(input.content ?? null)),
      file_id: null,
      status: "approved",
      created_at: now(),
    });
  }
}
