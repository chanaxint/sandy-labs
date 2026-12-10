/**
 * The questions before "Let's build your brand" (owner's brief, December 2026): a few
 * yes/no questions about what the visitor wants for their business, each with a small
 * moving picture of it, asked one by one on the start screen (components/site/StartHooks.tsx)
 * before the form's steps. They speak to what a business owner hopes for; they promise no
 * numbers. Both answers are a yes, in different directions ("Yes, both" / "Being seen comes first"),
 * never a guilt line. The answers are kept on this
 * device with the start flow and shown in its summary.
 */
import type { Localized } from "@/lib/i18n/types";

export type HookId = "costs" | "sales" | "night";

/**
 * Both answers are a "yes" (owner's brief: no refusal, no guilt line, nothing that makes them
 * feel they're missing out): the first takes the whole wish, `other` takes it in another
 * direction. Each comes back as a line of their brand (`goal` or `otherGoal`).
 */
export const hooks: { id: HookId; question: Localized; yes: Localized; other: Localized; goal: Localized; otherGoal: Localized }[] = [
  {
    id: "costs",
    question: {
      en: "Would you like to spend less and be seen more?",
      tr: "Maliyetlerinizi düşürüp görünürlüğünüzü artırmak ister misiniz?",
    },
    yes: { en: "Yes, both", tr: "Evet, ikisi de" },
    other: { en: "Being seen comes first", tr: "Önce görünür olmak istiyorum" },
    goal: { en: "Lower costs, more visibility", tr: "Daha düşük maliyet, daha çok görünürlük" },
    otherGoal: { en: "Being seen first", tr: "Önce görünür olmak" },
  },
  {
    id: "sales",
    question: {
      en: "Would you like to watch your sales climb, month after month?",
      tr: "Satışlarınızın her ay biraz daha yükseldiğini görmek ister misiniz?",
    },
    yes: { en: "Yes, that's the goal", tr: "Evet, hedefim bu" },
    other: { en: "Regular customers first", tr: "Önce düzenli müşteri istiyorum" },
    goal: { en: "Growing sales", tr: "Artan satışlar" },
    otherGoal: { en: "Regular customers first", tr: "Önce düzenli müşteriler" },
  },
  {
    id: "night",
    question: {
      en: "What if your customers got an answer even while you sleep?",
      tr: "Siz uyurken bile müşterilerinize cevap veren bir ekibiniz olsa?",
    },
    yes: { en: "I'd love that", tr: "Harika olurdu" },
    other: { en: "Working hours are enough", tr: "Mesai saatlerinde yeter" },
    goal: { en: "Customers answered around the clock", tr: "Müşterilere gece gündüz cevap" },
    otherGoal: { en: "Customers answered in working hours", tr: "Mesai saatlerinde müşterilere cevap" },
  },
];

export const hookCopy = {
  /** Under the last question, before the form: the turn from wishes to the brand. */
  goalsRow: { en: "What you want", tr: "İstedikleriniz" },
} satisfies Record<string, Localized>;

export type HookAnswers = Partial<Record<HookId, boolean>>;
const key = "sandy-start-hooks";

export function loadHooks(): HookAnswers {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "{}") as HookAnswers;
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function saveHooks(a: HookAnswers) {
  try {
    localStorage.setItem(key, JSON.stringify(a));
  } catch {
    // Storage blocked: kept for this visit only.
  }
}

export function clearHooks() {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing saved.
  }
}

/** What they chose for each question answered, in their language (both answers are wishes). */
export function goalsOf(a: HookAnswers, lang: "en" | "tr"): string[] {
  return hooks.filter((h) => a[h.id] !== undefined && a[h.id] !== null).map((h) => (a[h.id] ? h.goal : h.otherGoal)[lang]);
}
