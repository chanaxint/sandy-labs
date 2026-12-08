/**
 * Action policy: the agents only WRITE (plans, copy, briefs, proposals). They never perform
 * an external or irreversible action: no publishing ads or a website, no spending,
 * purchases or payments, no e-mail, no deleting data, no connecting accounts.
 *
 * When work implies such an action, a specialist lists it in its proposal's `actions`.
 * Every listed action is stored with `requires_customer_approval: true` and
 * `executed: false`, and NOTHING executes it: there is no executor in this codebase.
 * Approving a proposal saves its decisions and deliverables; the actions are handed back
 * to the customer as steps to carry out themselves (or to approve one by one once real
 * integrations exist, each behind its own explicit confirmation).
 */
import { z } from "zod";

export const EXTERNAL_ACTION_KINDS = [
  "publish_ads",
  "spend_money",
  "purchase",
  "payment",
  "send_email",
  "publish_website",
  "delete_data",
  "connect_account",
  "other_external",
] as const;
export type ExternalActionKind = (typeof EXTERNAL_ACTION_KINDS)[number];

/** What a model may propose (it cannot set approval or execution fields). */
export const ProposedActionSchema = z.object({
  kind: z.enum(EXTERNAL_ACTION_KINDS).describe("The kind of external or irreversible action the customer would take."),
  title: z.string().describe("The action in a few words, e.g. 'Launch the spring ad campaign'."),
  details: z.string().describe("What exactly would be done, where, and with which budget or audience if relevant. Never invent figures."),
});
export type ProposedAction = z.infer<typeof ProposedActionSchema>;

/** How an action is stored: always waiting for the customer, never executed. */
export const StoredActionSchema = ProposedActionSchema.extend({
  requires_customer_approval: z.literal(true),
  executed: z.literal(false),
});
export type StoredAction = z.infer<typeof StoredActionSchema>;

export function toStoredActions(actions: readonly ProposedAction[] | null | undefined): StoredAction[] {
  return (actions ?? []).map((a) => ({ kind: a.kind, title: a.title, details: a.details, requires_customer_approval: true, executed: false }));
}

/** The rule every system prompt carries. */
export const ACTION_POLICY_CORE = [
  "You only write: plans, copy, briefs and proposals. You never perform external or irreversible actions:",
  "no publishing ads or websites, no spending money, purchases or payments, no sending e-mail, no deleting data,",
  "no connecting accounts. You have no tools for them and must never claim to have done any of them.",
].join(" ");

/** For specialists (their proposals carry `actions`). */
export const ACTION_POLICY_RULES = `${ACTION_POLICY_CORE} If the work needs such an action, list it in \`actions\` as a step the customer will carry out or approve themselves.`;

/** For the router (it answers or hands work on; it proposes no actions itself). */
export const ROUTER_ACTION_POLICY = `${ACTION_POLICY_CORE} If the customer asks for one, explain that the team prepares it and the customer carries it out or approves it themselves.`;

const actionLabel: Record<ExternalActionKind, { en: string; tr: string }> = {
  publish_ads: { en: "Publish ads", tr: "Reklam yayınlama" },
  spend_money: { en: "Spend budget", tr: "Bütçe harcama" },
  purchase: { en: "Purchase", tr: "Satın alma" },
  payment: { en: "Payment", tr: "Ödeme" },
  send_email: { en: "Send e-mail", tr: "E-posta gönderme" },
  publish_website: { en: "Publish website", tr: "Web sitesini yayınlama" },
  delete_data: { en: "Delete data", tr: "Veri silme" },
  connect_account: { en: "Connect an account", tr: "Hesap bağlama" },
  other_external: { en: "External action", tr: "Dış işlem" },
};

export function actionLine(action: Pick<StoredAction, "kind" | "title" | "details">, lang: "en" | "tr"): string {
  return `- ${actionLabel[action.kind][lang]}: ${action.title}. ${action.details}`.trim();
}
