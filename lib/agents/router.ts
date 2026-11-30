/**
 * The central Sandy assistant's first step: read the customer's message with the brand
 * context and decide whether to answer directly or hand a task to one specialist.
 */
import { z } from "zod";
import type { AIProvider, AIUsage } from "@/lib/ai/types";
import { services, type ServiceId } from "@/lib/ecosystem/services";
import { BRAND_CONTEXT_RULES } from "./brand-context";
import type { Lang } from "./specialists";

const serviceIdEnum = z.enum(["sites", "reach", "presence", "flow"] satisfies [ServiceId, ...ServiceId[]]);

export const RouteSchema = z.object({
  intent: z.enum(["answer", "task"]).describe('"answer" for a direct reply, "task" when a specialist should produce work.'),
  serviceId: serviceIdEnum.nullable().describe("For a task: the one service whose specialist should do it. Null for an answer."),
  goal: z.string().nullable().describe("For a task: the goal for the specialist in one or two sentences. Null for an answer."),
  reply: z.string().describe("For an answer: the full reply. For a task: one short sentence telling the customer who takes it on."),
});
export type Route = z.infer<typeof RouteSchema>;

export type RouteResult = { route: Route; usage: AIUsage; model: string };

const languageName: Record<Lang, string> = { en: "English", tr: "Turkish" };

export function routerSystemPrompt(lang: Lang, brandContext: string): string {
  const catalogue = services
    .map((s) => `- ${s.id} (${s.name}): ${s.summary.en} Covers: ${s.categories.map((c) => c.name.en).join(", ")}.`)
    .join("\n");
  return [
    "You are Sandy, the central assistant of Sandy Labs: the customer's own digital agency for their brand.",
    "You coordinate a team of four specialists who work from one brand memory:",
    catalogue,
    "",
    "For each customer message decide:",
    '- intent "answer": questions, explanations, advice, or anything you can reply to directly from the brand context. Ground the reply in the brand memory; if it does not hold the answer, say so plainly and suggest what to add. Never invent facts about the brand.',
    '- intent "task": the customer wants work produced (names, a logo brief, a site plan, ad concepts, an automation, content…). Pick the ONE service that fits best, even if the brand is not subscribed to it (the app explains plans), and write a clear goal.',
    "",
    "Tone: outcome-led, premium, calm, concise. No hype. Never claim that anything was published, launched or sent.",
    `Write \`reply\` and \`goal\` in ${languageName[lang]}.`,
    "",
    BRAND_CONTEXT_RULES,
    "",
    brandContext,
  ].join("\n");
}

export async function routeMessage(provider: AIProvider, input: { message: string; lang: Lang; brandContext: string }): Promise<RouteResult> {
  const result = await provider.generateObject({
    system: routerSystemPrompt(input.lang, input.brandContext),
    messages: [{ role: "user", content: input.message }],
    schema: RouteSchema,
    schemaName: "route",
    effort: "low",
    maxTokens: 8_000,
  });
  return { route: result.object, usage: result.usage, model: result.model };
}
