/**
 * A bot's setup as the server sees it (docs/business-bots-platform.md, "How a customer gets a
 * bot"): the answers sent from the browser are read against the bot's own questions (only
 * their ids, each in its kind's shape and size), then checked with the form's own rules
 * (`answered`, `problem`), and the bot engine's settings are made from them. Nothing the
 * browser says about completeness is trusted. Pure: no database, usable in unit tests.
 */
import { z } from "zod";
import type { BusinessBotId } from "@/lib/bots/ids";
import { botSetups } from "@/lib/bots/setup";
import { answered, days, problem, type Answer, type Answers, type Question } from "@/lib/bots/setup/types";

const line = z.string().max(500);
const long = z.string().max(4000);

/** The shape an answer of each kind may have; anything else is dropped. */
function shapeOf(q: Question): z.ZodType<Answer> {
  switch (q.kind) {
    case "text":
      return line;
    case "longText":
      return long;
    case "choice":
      return z.string().max(200);
    case "multi":
      return z.array(z.string().max(100)).max(40);
    case "list":
      return z.array(line).max(30);
    case "number":
      return z.number().finite().min(q.min).max(q.max);
    case "hours":
      return z.object(Object.fromEntries(days.map((d) => [d, z.object({ open: z.boolean(), from: z.string().max(5), to: z.string().max(5) })]))) as unknown as z.ZodType<Answer>;
    case "priceList":
      return z.array(z.object({ name: line, duration: z.string().max(60), price: z.string().max(60) })).max(200);
    case "faq":
      return z.array(z.object({ q: line, a: long })).max(60);
  }
}

export type SetupCheck = {
  /** The answers kept: only this bot's questions, each in its shape. */
  answers: Answers;
  /** Every question the setup needs is answered and nothing typed is wrong. */
  complete: boolean;
  /** Questions still to answer (ids). */
  missing: string[];
  /** Questions whose answer is wrong (ids): a phone number with letters, a bad IBAN. */
  wrong: string[];
  /** The bot engine's settings (the bot's former YAML shape). */
  settings: Record<string, unknown>;
};

export function checkSetup(bot: BusinessBotId, input: unknown, lang: "en" | "tr"): SetupCheck {
  const setup = botSetups[bot];
  const raw = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const answers: Answers = {};
  for (const q of setup.questions) {
    if (!(q.id in raw)) continue;
    const parsed = shapeOf(q).safeParse(raw[q.id]);
    if (!parsed.success) continue;
    const v = parsed.data;
    // A choice is one of its options, or their own words where the question takes them.
    if (q.kind === "choice" && !q.other && !q.options.some((o) => o.id === v)) continue;
    if (q.kind === "multi" && !(v as string[]).every((id) => q.options.some((o) => o.id === id))) continue;
    answers[q.id] = v;
  }
  const asked = setup.questions.filter((q) => !q.showIf || q.showIf(answers));
  const missing = asked.filter((q) => !q.optional && !answered(q, answers[q.id])).map((q) => q.id);
  const wrong = asked.filter((q) => answers[q.id] !== undefined && problem(q, answers[q.id])).map((q) => q.id);
  return {
    answers,
    complete: missing.length === 0 && wrong.length === 0,
    missing,
    wrong,
    settings: setup.toSettings(answers, lang),
  };
}
