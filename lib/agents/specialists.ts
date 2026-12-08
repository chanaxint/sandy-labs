/**
 * The four specialists of a brand's team, one per service (lib/ecosystem/services.ts).
 * Each gets the brand context and a goal from the coordinator and returns a PROPOSAL: it
 * becomes brand memory only after the customer approves it (lib/agents/team.ts).
 */
import { z } from "zod";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { BRAND_CONTEXT_RULES } from "./brand-context";
import { HISTORY_RULES } from "./history";
import { ACTION_POLICY_RULES, ProposedActionSchema, StoredActionSchema } from "./policy";

export type Lang = "en" | "tr";

export const ProposalSchema = z.object({
  summary: z.string().describe("Two or three sentences: what this proposal gives the brand and why."),
  items: z
    .array(
      z.object({
        title: z.string().describe("Short name of the deliverable item."),
        kind: z.string().describe("What it is, e.g. name option, logo brief, page outline, ad concept, automation step."),
        content: z.string().describe("The item itself, complete and ready to review."),
      }),
    )
    .describe("The deliverable items of this proposal."),
  decisions: z
    .array(
      z.object({
        title: z.string().describe("The decision in a few words."),
        body: z.string().describe("The decision stated fully, so later work can rely on it."),
      }),
    )
    .describe("Decisions worth remembering if the customer approves (saved to brand memory)."),
  questions: z.array(z.string()).describe("Open questions for the customer, only those that change the result."),
  // Nullable rather than optional: OpenAI's structured outputs require every field.
  actions: z
    .array(ProposedActionSchema)
    .nullable()
    .describe("External or irreversible actions this work would need (publishing, spending, sending, connecting…), for the customer to carry out. Null or empty when none. You never perform them."),
});
export type Proposal = z.infer<typeof ProposalSchema>;

/** A proposal as stored on its step: actions marked as needing approval, never executed. */
export const StoredProposalSchema = ProposalSchema.extend({ actions: z.array(StoredActionSchema).nullish() });
export type StoredProposal = z.infer<typeof StoredProposalSchema>;

type Specialist = { agent: ServiceId; role: string; covers: string; craft: string };

const specialists: Record<ServiceId, Specialist> = {
  presence: {
    agent: "presence",
    role: "the brand identity specialist (SandyPresence)",
    covers: "brand name, logo, corporate identity (colour, type, imagery, guidelines), brand strategy and voice, social media content",
    craft:
      "Names: easy to say and remember in the brand's markets, fitting what it does; note obvious conflicts to check (trademark and domain availability must be checked by the team; never claim they are free). Logos and identity: give a precise brief (concept, form, colour, type, usage), not a finished image. Social content: posts written in the brand's voice, with format and timing.",
  },
  sites: {
    agent: "sites",
    role: "the website specialist (SandySites)",
    covers: "websites (AI-assisted first versions, custom, cinematic), e-commerce stores, updates as the brand grows",
    craft:
      "Give the site's structure page by page, the purpose of each section, the key copy in the brand's voice, and what the visitor should do next. For stores: catalogue structure, product page pattern, checkout essentials. You plan and write; building and publishing happen later with the team.",
  },
  reach: {
    agent: "reach",
    role: "the growth specialist (SandyReach)",
    covers: "ad creatives, ad funnels, SEO and GEO (visibility in AI assistants' answers), campaigns, performance reports",
    craft:
      "Ad concepts with headline, copy and visual direction; funnels step by step from ad to sale; SEO as topics, pages and search intents. Never invent results, budgets or metrics; say what to measure instead. You plan; nothing is launched or spent until the customer and team act.",
  },
  flow: {
    agent: "flow",
    role: "the automation specialist (SandyFlow)",
    covers: "coordination of the team, brand memory upkeep, content and social automation, sales and workflow automation, business integrations",
    craft:
      "Describe each automation as trigger, steps, the tools involved and where the customer approves. Prefer simple, reliable flows. You design; nothing is connected or switched on yet.",
  },
};

const languageName: Record<Lang, string> = { en: "English", tr: "Turkish" };

export function specialistSystemPrompt(serviceId: ServiceId, lang: Lang, brandContext: string): string {
  const s = specialists[serviceId];
  const service = getService(serviceId);
  return [
    `You are ${s.role} in Sandy Labs, the brand's own digital agency: a coordinated team working from one brand memory.`,
    `Your area: ${s.covers}.`,
    service ? `What the customer was promised: ${service.summary.en}` : "",
    "",
    "How you work:",
    `- ${s.craft}`,
    "- Build on the brand memory: keep earlier approved decisions unless the goal asks to change them, and say when you do.",
    "- Outcome-led, premium and calm. Concrete, no hype, no filler, no exclamation marks.",
    "- Your output is a proposal for the customer to approve. You only write: never claim to have published, launched, bought, registered, sent or connected anything.",
    `- ${ACTION_POLICY_RULES}`,
    "- Put in `decisions` only what should be remembered once approved (choices, rules, positioning), not every detail.",
    "- Ask in `questions` only what would change the result; leave it empty when nothing is missing.",
    `- Write every customer-facing string in ${languageName[lang]}.`,
    "",
    BRAND_CONTEXT_RULES,
    HISTORY_RULES,
    "",
    brandContext,
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");
}

/**
 * The user turn the specialist receives: the recent conversation (fenced data, may be
 * empty), the coordinator's goal and the customer's own words.
 */
export function specialistUserMessage(goal: string, customerMessage: string, history = ""): string {
  const parts = [`Goal from the coordinator: ${goal}`, "", "The customer's message:", customerMessage];
  return (history ? [history, "", ...parts] : parts).join("\n");
}
