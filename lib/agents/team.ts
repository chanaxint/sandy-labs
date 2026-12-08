/**
 * The coordinated team, provider injected: `createAssistant(provider)` returns the
 * `runAssistantTurn` / `approveStep` / `retryTask` functions defined in contracts.ts. The
 * app uses the server wrappers in lib/agents/assistant.ts (provider from the environment);
 * tests pass a fake provider here.
 *
 * Everything is bound to the `BrandStore` the caller hands in (already scoped to one
 * workspace after a membership check). No workspace id ever comes from a model.
 *
 * Spend safety, for every model call:
 *  1. the model's price must be verified or owner-confirmed (lib/ai/pricing.ts), else the
 *     assistant answers "not configured" and calls nothing;
 *  2. `checkLimits` is a fast pre-check; the authority is `store.reserveUsage`, which
 *     reserves the worst case (estimated input + max output) atomically before the call;
 *  3. after the call the reservation is settled with the actual usage; on failure it is
 *     released, or settled with the tokens the provider reports as spent (a refusal).
 *
 * Deadlines: router ~30 s, specialist ~90 s, the whole turn ~125 s. A call that passes its
 * deadline is aborted (the SDK's own retries included), the task is marked failed and its
 * reservation released. The SDK retries only retryable errors (lib/ai/anthropic.ts).
 *
 * Action policy (lib/agents/policy.ts): agents only write. Proposed external actions are
 * stored as needing the customer's approval and are never executed: no executor exists.
 */
import { estimateCostUsd, estimateTokens, type ModelPrice } from "@/lib/ai/pricing";
import { AIProviderError, type AIProvider, type AIUsage, type GenerateObjectInput, type GenerateObjectResult } from "@/lib/ai/types";
import type { AgentTaskRow } from "@/lib/db/types";
import { bundles } from "@/lib/ecosystem/plans";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { renderBrandContext } from "./brand-context";
import type { ApproveStep, AssistantTurnResult, BrandStore, RetryTask, RunAssistantTurn } from "./contracts";
import { HISTORY_FETCH_LIMIT, renderHistory } from "./history";
import { checkLimits, type LimitName } from "./limits";
import { actionLine, toStoredActions, type StoredAction } from "./policy";
import { routeCall } from "./router";
import {
  ProposalSchema,
  specialistSystemPrompt,
  specialistUserMessage,
  StoredProposalSchema,
  type Lang,
  type Proposal,
  type StoredProposal,
} from "./specialists";

const SPECIALIST_MAX_TOKENS = 16_000;
/** A failed task can be re-run at most this many times. */
export const MAX_TASK_RETRIES = 2;
/** Margin on the local input estimate (chars/4), plus the structured-output schema the API adds. */
const INPUT_ESTIMATE_MARGIN = 1.25;
const SCHEMA_OVERHEAD_TOKENS = 1_000;

export type AssistantOptions = {
  /** Router call deadline (ms). */
  routerTimeoutMs?: number;
  /** Specialist call deadline (ms). */
  specialistTimeoutMs?: number;
  /** Deadline for the whole turn (ms); each call gets at most what is left of it. */
  turnDeadlineMs?: number;
};

const DEFAULT_OPTIONS: Required<AssistantOptions> = { routerTimeoutMs: 30_000, specialistTimeoutMs: 90_000, turnDeadlineMs: 125_000 };

const copy = {
  notConfigured: {
    en: "The Sandy assistant isn't connected yet. Your brand memory is safe; nothing was sent to a model and nothing was generated.",
    tr: "Sandy asistanı henüz bağlı değil. Marka hafızan güvende; hiçbir şey bir modele gönderilmedi ve hiçbir şey üretilmedi.",
  },
  priceNotConfirmed: {
    en: "The Sandy assistant isn't switched on yet: the price of its model hasn't been confirmed, so your workspace's spending limit couldn't be enforced. Nothing was sent to a model and nothing was generated.",
    tr: "Sandy asistanı henüz açılmadı: modelinin fiyatı doğrulanmadığı için çalışma alanının harcama sınırı uygulanamazdı. Hiçbir şey bir modele gönderilmedi ve hiçbir şey üretilmedi.",
  },
  limit: {
    tokens: {
      en: "This month's usage allowance for your workspace is used up, so I can't take on more right now. It renews next month.",
      tr: "Çalışma alanının bu ayki kullanım hakkı doldu, bu yüzden şu an yeni bir iş alamıyorum. Hak gelecek ay yenilenir.",
    },
    cost: {
      en: "This month's budget for your workspace is used up, so I can't take on more right now. It renews next month.",
      tr: "Çalışma alanının bu ayki bütçesi doldu, bu yüzden şu an yeni bir iş alamıyorum. Bütçe gelecek ay yenilenir.",
    },
    daily_tasks: {
      en: "You've reached today's number of new tasks. I can still answer questions; new work can start tomorrow.",
      tr: "Bugünkü yeni iş sınırına ulaştın. Sorularını yanıtlamaya devam edebilirim; yeni işler yarın başlayabilir.",
    },
    open_tasks: {
      en: "Several proposals are still waiting for you. Approve or reject one of them and I'll start the next task.",
      tr: "Seni bekleyen birkaç öneri var. Birini onayla ya da reddet, sonraki işe başlayayım.",
    },
  } satisfies Record<LimitName, Record<Lang, string>>,
  error: {
    refusal: {
      en: "I can't help with this request as it's written. Could you rephrase what you need for your brand?",
      tr: "Bu isteğe yazıldığı haliyle yardımcı olamıyorum. Markan için neye ihtiyacın olduğunu farklı anlatabilir misin?",
    },
    timeout: {
      en: "This took longer than it should, so I stopped it. Nothing was added to your brand memory; you can try again.",
      tr: "Bu iş beklenenden uzun sürdü, bu yüzden durdurdum. Marka hafızana hiçbir şey eklenmedi; tekrar deneyebilirsin.",
    },
    busy: {
      en: "The team can't be reached right now. Nothing was changed; please try again in a moment.",
      tr: "Ekibe şu an ulaşılamıyor. Hiçbir şey değişmedi; birazdan tekrar dener misin?",
    },
    generic: {
      en: "Something went wrong on our side and this request couldn't be completed. Nothing was added to your brand memory; please try again.",
      tr: "Bizim tarafımızda bir sorun oldu ve bu istek tamamlanamadı. Marka hafızana hiçbir şey eklenmedi; lütfen tekrar dene.",
    },
  },
  retry: {
    notFound: { en: "That task couldn't be found.", tr: "Bu iş bulunamadı." },
    notFailed: {
      en: "Only a task that failed can be retried, and this one isn't failed (it may already be running).",
      tr: "Yalnızca başarısız olan bir iş yeniden denenebilir; bu iş başarısız durumda değil (zaten çalışıyor olabilir).",
    },
    tooMany: {
      en: "This task has already been retried twice. Send a new message to start it afresh.",
      tr: "Bu iş zaten iki kez yeniden denendi. Baştan başlatmak için yeni bir mesaj gönder.",
    },
    unavailable: { en: "Retrying isn't available right now.", tr: "Yeniden deneme şu an kullanılamıyor." },
  },
  approval: {
    notFound: { en: "That proposal couldn't be found.", tr: "Bu öneri bulunamadı." },
    notWaiting: { en: "That proposal isn't waiting for approval anymore.", tr: "Bu öneri artık onay beklemiyor." },
    unreadable: { en: "That proposal couldn't be read, so nothing was saved.", tr: "Bu öneri okunamadı, bu yüzden hiçbir şey kaydedilmedi." },
    failed: { en: "Your choice couldn't be saved. Please try again.", tr: "Seçimin kaydedilemedi. Lütfen tekrar dene." },
  },
};

/** "SandyReach isn't in your plan; it's available on its own or in Growth and Full agency." */
export function serviceNotIncludedReply(serviceId: ServiceId, lang: Lang): string {
  const name = getService(serviceId)?.name ?? serviceId;
  const inBundles = bundles.filter((b) => b.services.includes(serviceId)).map((b) => b.name[lang]);
  const list = joinList(inBundles, lang);
  if (lang === "tr") {
    return `${name} şu anki planında yok. ${name} tek başına${list ? ` ya da ${list} paket${inBundles.length > 1 ? "lerinde" : "inde"}` : ""} sunuluyor. Planına eklediğinde bu işi hemen ekibe verebilirim.`;
  }
  return `${name} isn't part of your current plan. It's available on its own${list ? `, or in the ${list} bundle${inBundles.length > 1 ? "s" : ""}` : ""}. Once it's added, I can hand this to the team right away.`;
}

function joinList(items: string[], lang: Lang): string {
  if (items.length <= 1) return items[0] ?? "";
  const and = lang === "tr" ? "ve" : "and";
  return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
}

export function proposalReply(serviceId: ServiceId, proposal: Proposal | StoredProposal, lang: Lang): string {
  const name = getService(serviceId)?.name ?? serviceId;
  const t =
    lang === "tr"
      ? {
          intro: `${name} bir öneri hazırladı:`,
          includes: "İçindekiler:",
          questions: "Sana soruları:",
          actions: "Senin yapacağın adımlar (hiçbiri otomatik yapılmaz):",
          close: "Onaylarsan kararları marka hafızana kaydedilir; reddedersen hafıza değişmeden kalır.",
        }
      : {
          intro: `${name} has prepared a proposal:`,
          includes: "What it includes:",
          questions: "Questions for you:",
          actions: "Steps for you to take (none of them is carried out automatically):",
          close: "Approve it to save its decisions to your brand memory, or reject it to leave the memory unchanged.",
        };
  const parts = [`${t.intro} ${proposal.summary}`];
  if (proposal.items.length) parts.push([t.includes, ...proposal.items.map((i) => `- ${i.title}`)].join("\n"));
  if (proposal.questions.length) parts.push([t.questions, ...proposal.questions.map((q) => `- ${q}`)].join("\n"));
  if (proposal.actions?.length) parts.push([t.actions, ...proposal.actions.map((a) => actionLine(a, lang))].join("\n"));
  parts.push(t.close);
  return parts.join("\n\n");
}

/** What the customer reads after approving: what was saved, and what is left for them. */
export function approvalReply(input: { decisions: number; deliverables: number; actions: readonly StoredAction[] }, lang: Lang): string {
  const { decisions, deliverables, actions } = input;
  const head =
    lang === "tr"
      ? `Onaylandı. ${decisions} karar marka hafızana, ${deliverables} teslimat çalışma alanına kaydedildi. Hiçbir şey yayınlanmadı, gönderilmedi, satın alınmadı ya da bağlanmadı.`
      : `Approved. ${decisions} decision${decisions === 1 ? "" : "s"} saved to your brand memory and ${deliverables} deliverable${deliverables === 1 ? "" : "s"} recorded. Nothing was published, sent, bought or connected.`;
  if (actions.length === 0) return head;
  const intro =
    lang === "tr"
      ? "Bu adımları sen yaparsın (entegrasyonlar bağlandığında her birini ayrıca onaylayabileceksin):"
      : "For you to carry out yourself (or to approve one by one once integrations are connected):";
  return [head, [intro, ...actions.map((a) => actionLine(a, lang))].join("\n")].join("\n\n");
}

function errorReply(error: unknown, lang: Lang): string {
  if (error instanceof AIProviderError) {
    if (error.kind === "refusal") return copy.error.refusal[lang];
    if (error.kind === "timeout") return copy.error.timeout[lang];
    if (error.retryable) return copy.error.busy[lang];
  }
  return copy.error.generic[lang];
}

export type Assistant = { runAssistantTurn: RunAssistantTurn; approveStep: ApproveStep; retryTask: RetryTask };

export function createAssistant(provider: AIProvider | null, options: AssistantOptions = {}): Assistant {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  return {
    runAssistantTurn: (store, input) => runTurn(provider, opts, store, input),
    approveStep,
    retryTask: (store, input) => retryTask(provider, opts, store, input),
  };
}

// ---- Spend reservations and deadlines ----------------------------------------------------

/** A reservation refused by the store: the workspace's monthly allowance can't cover the call. */
class LimitError extends Error {
  constructor(readonly limit: "tokens" | "cost") {
    super(`limit: ${limit}`);
  }
}

type Run = { provider: AIProvider; store: BrandStore; price: ModelPrice; deadline: number; opts: Required<AssistantOptions> };
type UsageIds = { taskId?: string | null; stepId?: string | null };

/** Worst case for one call: estimated input + the full output allowance. */
export function estimateCall(input: Pick<GenerateObjectInput<unknown>, "system" | "messages" | "maxTokens">, price: ModelPrice): { tokens: number; costUsd: number } {
  const text = input.system + input.messages.map((m) => m.content).join("");
  const inputTokens = Math.ceil(estimateTokens(text) * INPUT_ESTIMATE_MARGIN) + SCHEMA_OVERHEAD_TOKENS;
  const outputTokens = input.maxTokens ?? SPECIALIST_MAX_TOKENS;
  return { tokens: inputTokens + outputTokens, costUsd: estimateCostUsd({ inputTokens, outputTokens }, price) ?? 0 };
}

/** One open reservation; settles or releases exactly once. */
class Reservation {
  private open = true;
  constructor(
    private readonly run: Run,
    readonly id: string,
  ) {}

  async settle(usage: AIUsage, model: string, ids: UsageIds = {}): Promise<void> {
    if (!this.open) return;
    this.open = false;
    const { provider, store, price } = this.run;
    // The served model can differ (a refusal fallback); it is priced on its own if known.
    const cost = provider.estimateCostUsd(usage, model) ?? estimateCostUsd(usage, price) ?? 0;
    await store.settleUsage(this.id, {
      provider: provider.id,
      model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costUsd: cost,
      taskId: ids.taskId ?? null,
      stepId: ids.stepId ?? null,
    });
  }

  async release(): Promise<void> {
    if (!this.open) return;
    this.open = false;
    await this.run.store.releaseUsage(this.id);
  }

  /** After a failed call: settle what the provider says was spent, else release. Never throws. */
  async closeAfterFailure(error: unknown, ids: UsageIds = {}): Promise<void> {
    try {
      if (error instanceof AIProviderError && error.usage) await this.settle(error.usage, error.model ?? this.run.provider.model, ids);
      else await this.release();
    } catch {
      // Keep the original failure; an unsettled reservation is the store's to expire.
    }
  }
}

async function reserve(run: Run, input: GenerateObjectInput<unknown>): Promise<Reservation> {
  const estimate = estimateCall(input, run.price);
  const result = await run.store.reserveUsage(estimate);
  if (!result.ok) throw new LimitError(result.limit);
  return new Reservation(run, result.reservationId);
}

function timeoutError(ms: number): AIProviderError {
  return new AIProviderError("timeout", `No answer within ${Math.round(ms / 1000)} s.`, { retryable: true });
}

/** Runs `fn` with an AbortSignal that fires after `ms`; rejects with a timeout at that moment even if `fn` ignores the signal. */
async function withDeadline<T>(fn: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  const error = timeoutError(ms);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort(error);
      reject(error);
    }, ms);
  });
  const work = fn(controller.signal);
  work.catch(() => undefined); // a late rejection after the deadline is not unhandled
  try {
    return await Promise.race([work, expired]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One model call under an open reservation and a deadline (the call's own, capped by what
 * is left of the turn). On failure the reservation is closed and the error rethrown; on
 * success the caller settles it (it knows the step id).
 */
async function callModel<T>(run: Run, reservation: Reservation, input: GenerateObjectInput<T>, timeoutMs: number, ids: UsageIds = {}): Promise<GenerateObjectResult<T>> {
  const ms = Math.min(timeoutMs, run.deadline - Date.now());
  try {
    if (ms <= 0) throw timeoutError(0);
    return await withDeadline((signal) => run.provider.generateObject({ ...input, timeoutMs: ms, signal }), ms);
  } catch (error) {
    await reservation.closeAfterFailure(error, ids);
    throw error;
  }
}

// ---- The specialist ------------------------------------------------------------------------

function specialistCall(input: { serviceId: ServiceId; lang: Lang; goal: string; message: string; brandContext: string; history: string }): GenerateObjectInput<Proposal> {
  return {
    system: specialistSystemPrompt(input.serviceId, input.lang, input.brandContext),
    messages: [{ role: "user", content: specialistUserMessage(input.goal, input.message, input.history) }],
    schema: ProposalSchema,
    schemaName: "proposal",
    effort: "medium",
    maxTokens: SPECIALIST_MAX_TOKENS,
  };
}

/**
 * Runs the specialist for a task that is already "running", under its reservation. Stores
 * the proposal (actions marked as needing approval, never executed) as a step awaiting
 * approval. On failure, records a failed step (best effort) and rethrows.
 */
async function executeSpecialist(
  run: Run,
  reservation: Reservation,
  task: Pick<AgentTaskRow, "id">,
  serviceId: ServiceId,
  goal: string,
  input: GenerateObjectInput<Proposal>,
): Promise<{ stepId: string; proposal: StoredProposal }> {
  let result: GenerateObjectResult<Proposal>;
  try {
    result = await callModel(run, reservation, input, run.opts.specialistTimeoutMs, { taskId: task.id });
  } catch (error) {
    const kind = error instanceof AIProviderError ? error.kind : "unknown";
    await run.store
      .addStep({ taskId: task.id, agent: serviceId, input: { goal }, output: { error: kind }, status: "failed", needsApproval: false })
      .catch(() => undefined);
    throw error;
  }

  const proposal: StoredProposal = { ...result.object, actions: toStoredActions(result.object.actions) };
  let stepId: string | null = null;
  try {
    const step = await run.store.addStep({ taskId: task.id, agent: serviceId, input: { goal }, output: proposal, status: "awaiting_approval", needsApproval: true });
    stepId = step.id;
  } finally {
    await reservation.settle(result.usage, result.model, { taskId: task.id, stepId });
  }
  await run.store.setTaskStatus(task.id, "awaiting_approval");
  return { stepId, proposal };
}

function priceGate(provider: AIProvider, lang: Lang): { ok: true; price: ModelPrice } | { ok: false; result: AssistantTurnResult } {
  const check = provider.checkPrice();
  if (check.ok) return { ok: true, price: check.price };
  return { ok: false, result: { status: "not_configured", reply: copy.priceNotConfirmed[lang] } };
}

// ---- runAssistantTurn ----------------------------------------------------------------------

async function runTurn(
  provider: AIProvider | null,
  opts: Required<AssistantOptions>,
  store: BrandStore,
  input: { message: string; userId: string; lang: Lang },
): Promise<AssistantTurnResult> {
  const { message, userId, lang } = input;

  // a) No provider, or a model whose price can't be trusted: say so; never fake an answer.
  if (!provider) return { status: "not_configured", reply: copy.notConfigured[lang] };
  const gate = priceGate(provider, lang);
  if (!gate.ok) return gate.result;
  const run: Run = { provider, store, price: gate.price, deadline: Date.now() + opts.turnDeadlineMs, opts };

  let taskId: string | null = null;
  const reply = async (content: string) => {
    await store.addAssistantMessage({ role: "assistant", content, taskId, createdBy: null });
  };

  try {
    // b) Fast pre-check (the reservation below is the authority).
    const messageCheck = checkLimits(await store.limits(), "message");
    if (!messageCheck.ok) return { status: "limit_reached", reply: copy.limit[messageCheck.limit][lang], limit: messageCheck.limit };

    // c) Context: the thread so far (read before this message is stored), then the message.
    const history = renderHistory(await store.recentMessages(HISTORY_FETCH_LIMIT));
    await store.addAssistantMessage({ role: "user", content: message, createdBy: userId });
    const snapshot = await store.snapshot();
    const brandContext = renderBrandContext(snapshot);

    // d) Route it.
    const routeInput = routeCall({ message, lang, brandContext, history });
    const routeReservation = await reserve(run, routeInput);
    const routed = await callModel(run, routeReservation, routeInput, opts.routerTimeoutMs);
    await routeReservation.settle(routed.usage, routed.model);
    const route = routed.object;

    // e) A direct answer (also when the router asked for a task without saying which).
    if (route.intent === "answer" || !route.serviceId) {
      await reply(route.reply);
      return { status: "ok", reply: route.reply, routedTo: null, taskId: null, awaitingApprovalStepId: null };
    }

    // f) A task for one specialist.
    const serviceId = route.serviceId;
    if (!snapshot.services.includes(serviceId)) {
      const text = serviceNotIncludedReply(serviceId, lang);
      await reply(text);
      return { status: "service_not_included", reply: text, serviceId };
    }

    const taskCheck = checkLimits(await store.limits(), "task");
    if (!taskCheck.ok) {
      const text = copy.limit[taskCheck.limit][lang];
      await reply(text);
      return { status: "limit_reached", reply: text, limit: taskCheck.limit };
    }

    const goal = route.goal?.trim() || message;
    const callInput = specialistCall({ serviceId, lang, goal, message, brandContext, history });
    // Reserve before the task exists, so a refused reservation leaves nothing behind.
    const reservation = await reserve(run, callInput);
    let task: AgentTaskRow;
    try {
      task = await store.createTask({ serviceId, goal, createdBy: userId });
      taskId = task.id;
      await store.setTaskStatus(task.id, "running");
      await store.addStep({
        taskId: task.id,
        agent: "coordinator",
        input: { message },
        output: { intent: route.intent, serviceId, goal },
        status: "done",
        needsApproval: false,
      });
    } catch (error) {
      await reservation.release().catch(() => undefined);
      throw error;
    }

    const { stepId, proposal } = await executeSpecialist(run, reservation, task, serviceId, goal, callInput);
    const text = proposalReply(serviceId, proposal, lang);
    await reply(text);
    return { status: "ok", reply: text, routedTo: serviceId, taskId: task.id, awaitingApprovalStepId: stepId };
  } catch (error) {
    // g) Honest failure: mark the task failed, tell the customer, keep memory untouched.
    if (taskId) await store.setTaskStatus(taskId, "failed").catch(() => undefined);
    if (error instanceof LimitError) {
      const text = copy.limit[error.limit][lang];
      await reply(text).catch(() => undefined);
      return { status: "limit_reached", reply: text, limit: error.limit };
    }
    const text = errorReply(error, lang);
    await reply(text).catch(() => undefined);
    return { status: "error", reply: text };
  }
}

// ---- retryTask -----------------------------------------------------------------------------

function isRetryMarker(input: unknown): boolean {
  return typeof input === "object" && input !== null && "retry" in input && typeof (input as { retry: unknown }).retry === "number";
}

/**
 * Re-runs a FAILED task's specialist with its original goal. Only tasks of this workspace,
 * at most `MAX_TASK_RETRIES` times each, within the limits (pre-check + reservation).
 * Double clicks: the task is claimed (failed → running) before anything is spent, atomically
 * with `store.transitionTaskStatus` when available (else by re-reading the status), so a
 * second request finds it running and is refused.
 */
async function retryTask(
  provider: AIProvider | null,
  opts: Required<AssistantOptions>,
  store: BrandStore,
  input: { taskId: string; userId: string; lang: Lang },
): Promise<AssistantTurnResult> {
  const { taskId, lang } = input;
  if (!provider) return { status: "not_configured", reply: copy.notConfigured[lang] };
  const gate = priceGate(provider, lang);
  if (!gate.ok) return gate.result;
  const run: Run = { provider, store, price: gate.price, deadline: Date.now() + opts.turnDeadlineMs, opts };

  let claimed = false;
  const reply = async (content: string) => {
    await store.addAssistantMessage({ role: "assistant", content, taskId, createdBy: null });
  };

  try {
    const task = await store.getTask(taskId);
    // The store is bound to one workspace; the id check is a second lock.
    if (!task || task.workspace_id !== store.workspaceId) return { status: "error", reply: copy.retry.notFound[lang] };
    if (task.status !== "failed") return { status: "error", reply: copy.retry.notFailed[lang] };
    if (!store.listTaskSteps) return { status: "error", reply: copy.retry.unavailable[lang] };

    const steps = await store.listTaskSteps(task.id);
    const retries = steps.filter((s) => s.agent === "coordinator" && isRetryMarker(s.input)).length;
    if (retries >= MAX_TASK_RETRIES) return { status: "error", reply: copy.retry.tooMany[lang] };

    const snapshot = await store.snapshot();
    if (!snapshot.services.includes(task.service_id)) {
      return { status: "service_not_included", reply: serviceNotIncludedReply(task.service_id, lang), serviceId: task.service_id };
    }

    // Pre-check: monthly allowance, and room for one more open task (this one reopens).
    const limits = await store.limits();
    const check = checkLimits(limits, "message");
    if (!check.ok) return { status: "limit_reached", reply: copy.limit[check.limit][lang], limit: check.limit };
    if (limits.openTasks >= limits.maxOpenTasks) return { status: "limit_reached", reply: copy.limit.open_tasks[lang], limit: "open_tasks" };

    // Claim it (failed → running) before anything is spent: atomically when the store can,
    // else re-read the status right before marking it running.
    if (store.transitionTaskStatus) {
      if (!(await store.transitionTaskStatus(task.id, "failed", "running"))) return { status: "error", reply: copy.retry.notFailed[lang] };
    } else {
      const fresh = await store.getTask(task.id);
      if (!fresh || fresh.status !== "failed") return { status: "error", reply: copy.retry.notFailed[lang] };
      await store.setTaskStatus(task.id, "running");
    }
    claimed = true;

    const original = steps.find((s) => s.agent === "coordinator" && !isRetryMarker(s.input))?.input;
    const message =
      typeof original === "object" && original !== null && "message" in original && typeof (original as { message: unknown }).message === "string"
        ? (original as { message: string }).message
        : task.goal;
    const history = renderHistory(await store.recentMessages(HISTORY_FETCH_LIMIT));
    const brandContext = renderBrandContext(snapshot);
    const callInput = specialistCall({ serviceId: task.service_id, lang, goal: task.goal, message, brandContext, history });

    const reservation = await reserve(run, callInput);
    try {
      await store.addStep({
        taskId: task.id,
        agent: "coordinator",
        input: { retry: retries + 1 },
        output: { serviceId: task.service_id, goal: task.goal },
        status: "done",
        needsApproval: false,
      });
    } catch (error) {
      await reservation.release().catch(() => undefined);
      throw error;
    }

    const { stepId, proposal } = await executeSpecialist(run, reservation, task, task.service_id, task.goal, callInput);
    const text = proposalReply(task.service_id, proposal, lang);
    await reply(text);
    return { status: "ok", reply: text, routedTo: task.service_id, taskId: task.id, awaitingApprovalStepId: stepId };
  } catch (error) {
    if (claimed) await store.setTaskStatus(taskId, "failed").catch(() => undefined);
    if (error instanceof LimitError) return { status: "limit_reached", reply: copy.limit[error.limit][lang], limit: error.limit };
    const text = errorReply(error, lang);
    if (claimed) await reply(text).catch(() => undefined);
    return { status: "error", reply: text };
  }
}

// ---- approveStep ---------------------------------------------------------------------------

/**
 * The customer's verdict on a proposal. Approving writes each proposed decision to brand
 * memory (kind "decision", source "agent", approved by the customer), a summary note and a
 * deliverable per proposal item, then closes the task. It EXECUTES NOTHING: the proposal's
 * actions are listed in the reply for the customer to carry out themselves. Rejecting
 * closes the task and leaves memory untouched.
 */
export const approveStep: ApproveStep = async (store, { stepId, userId, approve, lang }) => {
  try {
    const step = await store.getStep(stepId);
    // The store is bound to one workspace and returns null for anything else; the id check
    // is a second lock in case a store implementation gets that wrong.
    if (!step || step.workspace_id !== store.workspaceId) return { status: "error", reply: copy.approval.notFound[lang] };
    if (step.status !== "awaiting_approval" || !step.needs_approval) return { status: "error", reply: copy.approval.notWaiting[lang] };

    if (!approve) {
      await store.setStepStatus(step.id, "rejected", null);
      await store.setTaskStatus(step.task_id, "canceled");
      return { status: "ok" };
    }

    const parsed = StoredProposalSchema.safeParse(step.output);
    if (!parsed.success) return { status: "error", reply: copy.approval.unreadable[lang] };
    const proposal = parsed.data;
    const actions = proposal.actions ?? [];
    const serviceName = step.agent === "coordinator" ? "Sandy" : (getService(step.agent)?.name ?? step.agent);

    // Mark it approved first, so a second click cannot write the decisions twice.
    await store.setStepStatus(step.id, "approved", userId);
    for (const d of proposal.decisions) {
      await store.addMemory({ kind: "decision", title: d.title, body: d.body, source: "agent", createdBy: null, approvedBy: userId });
    }
    const itemLines = proposal.items.map((i) => `- ${i.title}: ${i.content}`);
    await store.addMemory({
      kind: "note",
      title: `${serviceName}: ${lang === "tr" ? "onaylanan öneri" : "approved proposal"}`,
      body: [proposal.summary, ...itemLines].join("\n"),
      source: "agent",
      createdBy: null,
      approvedBy: userId,
    });
    for (const item of proposal.items) {
      await store.addDeliverable({ taskId: step.task_id, kind: item.kind, title: item.title, content: { body: item.content, agent: step.agent, stepId: step.id } });
    }
    await store.setTaskStatus(step.task_id, "done");
    return { status: "ok", reply: approvalReply({ decisions: proposal.decisions.length, deliverables: proposal.items.length, actions }, lang) };
  } catch {
    return { status: "error", reply: copy.approval.failed[lang] };
  }
};
