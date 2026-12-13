/**
 * The setup flow of a business bot (docs/business-bots-platform.md): one question per screen,
 * like a fitness app's onboarding. A bot's questions are data (lib/bots/setup/<bot>.ts);
 * components/bots/SetupFlow.tsx draws them. The answers, keyed by question id, are turned
 * into the bot engine's settings by the bot's `toSettings`.
 */
import type { Localized } from "@/lib/i18n/types";
import { checkValue, tooShort, wordy, type Check } from "@/lib/bots/setup/validate";

export type Option = {
  id: string;
  label: Localized;
  /** A line under the label. */
  hint?: Localized;
  /** A sample message shown in a speech bubble on the card (the assistant's tone). */
  sample?: Localized;
  /** Shown but not choosable yet (a connection that is not built). */
  soon?: boolean;
};

export type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const days: Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export type Hours = Record<Day, { open: boolean; from: string; to: string }>;

export type PriceRow = { name: string; duration: string; price: string };
export type FaqRow = { q: string; a: string };

export type Answer = string | string[] | number | Hours | PriceRow[] | FaqRow[];
export type Answers = Record<string, Answer>;

type Base = {
  id: string;
  /** The question, as the screen's title. */
  title: Localized;
  /** One short line under it, when the question needs it. */
  help?: Localized;
  /** Can be left empty (the screen offers "Skip"). */
  optional?: boolean;
  /** The skip button's own words, when "Skip" says too little ("I only work online"). */
  skip?: Localized;
  /** Asked only when this returns true (an earlier answer makes it relevant). */
  showIf?: (a: Answers) => boolean;
  /** A small label over the question: whose question it is (a set's flow names the bot). */
  group?: Localized;
};

export type Question = Base &
  (
    | { kind: "text"; placeholder?: Localized; input?: "text" | "tel" | "url" | "email"; example?: Localized; /** What the answer must look like. */ check?: Check }
    | { kind: "longText"; placeholder?: Localized }
    | { kind: "choice"; options: Option[]; other?: boolean }
    | { kind: "multi"; options: Option[]; defaults?: string[] }
    | { kind: "number"; unit: Localized; min: number; max: number; step: number; initial: number }
    | { kind: "hours" }
    | { kind: "priceList"; /** The middle column's name (default: duration). */ middle?: Localized }
    | { kind: "faq"; suggest: (a: Answers) => Localized[] }
    | { kind: "list"; placeholder: Localized; example?: Localized; check?: Check }
  );

export type BotSetup = {
  bot: string;
  name: Localized;
  /** The first screen: what the bot will do once set up, and how long the questions take. */
  intro: { title: Localized; body: Localized; minutes: number };
  questions: Question[];
  /** The review screen's title (default: a general one). */
  review?: Localized;
  /** The answers as the bot engine's settings (the shape of the bot's former YAML file). */
  toSettings: (a: Answers, lang: "en" | "tr") => Record<string, unknown>;
};

/** Whether a question has an answer worth keeping (an empty field counts as none). */
export function answered(q: Question, a: Answer | undefined): boolean {
  if (a === undefined) return false;
  if (typeof a === "string") return a.trim() !== "";
  if (typeof a === "number") return true;
  if (Array.isArray(a)) {
    if (q.kind === "priceList") return (a as PriceRow[]).some((r) => r.name.trim() !== "");
    if (q.kind === "faq") return (a as FaqRow[]).some((r) => r.q.trim() !== "" && r.a.trim() !== "");
    return (a as string[]).some((s) => s.trim() !== "");
  }
  if (q.kind === "hours") return days.some((d) => (a as Hours)[d]?.open);
  return true;
}

/** What is wrong with a typed answer (lib/bots/setup/validate.ts), or null. */
export function problem(q: Question, a: Answer | undefined): Localized | null {
  if (q.kind === "text" && typeof a === "string") {
    if (q.check) return checkValue(q.check, a);
    return a.trim() && !wordy(a, 2) ? tooShort : null;
  }
  if (q.kind === "longText" && typeof a === "string") return a.trim() && !wordy(a, 3) ? tooShort : null;
  if (q.kind === "choice" && typeof a === "string" && q.other && !q.options.some((o) => o.id === a)) {
    return a.trim() && !wordy(a, 2) ? tooShort : null;
  }
  if (q.kind === "list" && Array.isArray(a)) {
    for (const row of a as string[]) {
      const m = checkValue(q.check, String(row));
      if (m) return m;
    }
  }
  if (q.kind === "priceList" && Array.isArray(a)) {
    for (const row of a as PriceRow[]) {
      const m = checkValue("price", row.price ?? "");
      if (m) return m;
    }
  }
  return null;
}
