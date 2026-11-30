/**
 * The coordinated team, provider injected: `createAssistant(provider)` returns the
 * `runAssistantTurn` / `approveStep` pair defined in contracts.ts. The app uses the
 * server wrappers in lib/agents/assistant.ts (provider from the environment); tests pass
 * a fake provider here.
 *
 * Everything is bound to the `BrandStore` the caller hands in (already scoped to one
 * workspace after a membership check). No workspace id ever comes from a model.
 */
import { AIProviderError, type AIProvider, type AIUsage } from "@/lib/ai/types";
import { bundles } from "@/lib/ecosystem/plans";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { renderBrandContext } from "./brand-context";
import type { ApproveStep, AssistantTurnResult, BrandStore, RunAssistantTurn } from "./contracts";
import { checkLimits, type LimitName } from "./limits";
import { routeMessage } from "./router";
import { ProposalSchema, specialistSystemPrompt, specialistUserMessage, type Lang, type Proposal } from "./specialists";

const SPECIALIST_MAX_TOKENS = 16_000;

const copy = {
  notConfigured: {
    en: "The Sandy assistant isn't connected yet. Your brand memory is safe; nothing was sent to a model and nothing was generated.",
    tr: "Sandy asistanı henüz bağlı değil. Marka hafızan güvende; hiçbir şey bir modele gönderilmedi ve hiçbir şey üretilmedi.",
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
    busy: {
      en: "The team can't be reached right now. Nothing was changed; please try again in a moment.",
      tr: "Ekibe şu an ulaşılamıyor. Hiçbir şey değişmedi; birazdan tekrar dener misin?",
    },
    generic: {
      en: "Something went wrong on our side and this request couldn't be completed. Nothing was added to your brand memory; please try again.",
      tr: "Bizim tarafımızda bir sorun oldu ve bu istek tamamlanamadı. Marka hafızana hiçbir şey eklenmedi; lütfen tekrar dene.",
    },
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

export function proposalReply(serviceId: ServiceId, proposal: Proposal, lang: Lang): string {
  const name = getService(serviceId)?.name ?? serviceId;
  const t =
    lang === "tr"
      ? { intro: `${name} bir öneri hazırladı:`, includes: "İçindekiler:", questions: "Sana soruları:", close: "Onaylarsan kararları marka hafızana kaydedilir; reddedersen hafıza değişmeden kalır." }
      : { intro: `${name} has prepared a proposal:`, includes: "What it includes:", questions: "Questions for you:", close: "Approve it to save its decisions to your brand memory, or reject it to leave the memory unchanged." };
  const parts = [`${t.intro} ${proposal.summary}`];
  if (proposal.items.length) parts.push([t.includes, ...proposal.items.map((i) => `- ${i.title}`)].join("\n"));
  if (proposal.questions.length) parts.push([t.questions, ...proposal.questions.map((q) => `- ${q}`)].join("\n"));
  parts.push(t.close);
  return parts.join("\n\n");
}

function errorReply(error: unknown, lang: Lang): string {
  if (error instanceof AIProviderError) {
    if (error.kind === "refusal") return copy.error.refusal[lang];
    if (error.retryable) return copy.error.busy[lang];
  }
  return copy.error.generic[lang];
}

export type Assistant = { runAssistantTurn: RunAssistantTurn; approveStep: ApproveStep };

export function createAssistant(provider: AIProvider | null): Assistant {
  return { runAssistantTurn: (store, input) => runTurn(provider, store, input), approveStep };
}

async function recordUsage(
  store: BrandStore,
  provider: AIProvider,
  call: { usage: AIUsage; model: string },
  ids: { taskId?: string | null; stepId?: string | null } = {},
): Promise<void> {
  // Unknown price → 0 here; the monthly token cap still applies (lib/ai/pricing.ts).
  const cost = provider.estimateCostUsd(call.usage, call.model);
  await store.recordUsage({
    provider: provider.id,
    model: call.model,
    inputTokens: call.usage.inputTokens,
    outputTokens: call.usage.outputTokens,
    costUsd: cost ?? 0,
    taskId: ids.taskId ?? null,
    stepId: ids.stepId ?? null,
  });
}

/** Records the tokens a failed call still spent (a refusal, a truncated answer). */
async function recordFailedUsage(store: BrandStore, provider: AIProvider, error: unknown, ids: { taskId?: string | null } = {}): Promise<void> {
  if (error instanceof AIProviderError && error.usage) {
    await recordUsage(store, provider, { usage: error.usage, model: error.model ?? provider.model }, ids).catch(() => undefined);
  }
}

async function runTurn(
  provider: AIProvider | null,
  store: BrandStore,
  input: { message: string; userId: string; lang: Lang },
): Promise<AssistantTurnResult> {
  const { message, userId, lang } = input;

  // a) No provider: say so honestly; never produce a made-up answer.
  if (!provider) return { status: "not_configured", reply: copy.notConfigured[lang] };

  let taskId: string | null = null;
  const reply = async (content: string) => {
    await store.addAssistantMessage({ role: "assistant", content, taskId, createdBy: null });
  };

  try {
    // b) Spending guards before any model call.
    const messageCheck = checkLimits(await store.limits(), "message");
    if (!messageCheck.ok) return { status: "limit_reached", reply: copy.limit[messageCheck.limit][lang], limit: messageCheck.limit };

    // c) Store the customer's message, then route it.
    await store.addAssistantMessage({ role: "user", content: message, createdBy: userId });
    const snapshot = await store.snapshot();
    const brandContext = renderBrandContext(snapshot);

    let routed;
    try {
      routed = await routeMessage(provider, { message, lang, brandContext });
    } catch (error) {
      await recordFailedUsage(store, provider, error);
      throw error;
    }
    await recordUsage(store, provider, routed);
    const { route } = routed;

    // d) A direct answer (also when the router asked for a task without saying which).
    if (route.intent === "answer" || !route.serviceId) {
      await reply(route.reply);
      return { status: "ok", reply: route.reply, routedTo: null, taskId: null, awaitingApprovalStepId: null };
    }

    // e) A task for one specialist.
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
    const task = await store.createTask({ serviceId, goal, createdBy: userId });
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

    let proposal: Proposal;
    let specialistCall: { usage: AIUsage; model: string };
    try {
      const result = await provider.generateObject({
        system: specialistSystemPrompt(serviceId, lang, brandContext),
        messages: [{ role: "user", content: specialistUserMessage(goal, message) }],
        schema: ProposalSchema,
        schemaName: "proposal",
        effort: "medium",
        maxTokens: SPECIALIST_MAX_TOKENS,
      });
      proposal = result.object;
      specialistCall = { usage: result.usage, model: result.model };
    } catch (error) {
      await recordFailedUsage(store, provider, error, { taskId: task.id });
      throw error;
    }

    let stepId: string | null = null;
    try {
      const step = await store.addStep({
        taskId: task.id,
        agent: serviceId,
        input: { goal },
        output: proposal,
        status: "awaiting_approval",
        needsApproval: true,
      });
      stepId = step.id;
    } finally {
      await recordUsage(store, provider, specialistCall, { taskId: task.id, stepId });
    }
    await store.setTaskStatus(task.id, "awaiting_approval");

    const text = proposalReply(serviceId, proposal, lang);
    await reply(text);
    return { status: "ok", reply: text, routedTo: serviceId, taskId: task.id, awaitingApprovalStepId: stepId };
  } catch (error) {
    // f) Honest failure: mark the task failed, tell the customer, keep memory untouched.
    if (taskId) await store.setTaskStatus(taskId, "failed").catch(() => undefined);
    const text = errorReply(error, lang);
    await reply(text).catch(() => undefined);
    return { status: "error", reply: text };
  }
}

/**
 * The customer's verdict on a proposal. Approving writes each proposed decision to brand
 * memory (kind "decision", source "agent", approved by the customer) plus a summary note,
 * and closes the task. Rejecting closes the task and leaves memory untouched.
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

    const parsed = ProposalSchema.safeParse(step.output);
    if (!parsed.success) return { status: "error", reply: copy.approval.unreadable[lang] };
    const proposal = parsed.data;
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
    await store.setTaskStatus(step.task_id, "done");
    return { status: "ok" };
  } catch {
    return { status: "error", reply: copy.approval.failed[lang] };
  }
};
