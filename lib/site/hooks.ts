/**
 * The questions before "Let's build your brand" (owner's brief, December 2026): a few
 * yes/no questions about what the visitor wants for their business, each with a small
 * moving picture of it, asked one by one on the start screen (components/site/StartHooks.tsx)
 * before the form's steps. They speak to what a business owner hopes for; they promise no
 * numbers. The second answer is no refusal but a softer way in ("Show me how first"),
 * never a guilt line. The answers are kept on this
 * device with the start flow and shown in its summary.
 */
import type { Localized } from "@/lib/i18n/types";

export type HookId = "costs" | "sales" | "night";

/**
 * `other` is the second answer: not a "no" that ends the thought (owner's brief), but a gentler
 * way to stay with it. It counts as not chosen as a goal; it never pushes.
 */
export const hooks: { id: HookId; question: Localized; yes: Localized; other: Localized; goal: Localized }[] = [
  {
    id: "costs",
    question: {
      en: "Would you like to spend less and be seen more?",
      tr: "Maliyetlerinizi düşürüp görünürlüğünüzü artırmak ister misiniz?",
    },
    yes: { en: "Yes, I would", tr: "Evet, isterim" },
    other: { en: "Show me how first", tr: "Önce nasıl olacağını göreyim" },
    goal: { en: "Lower costs, more visibility", tr: "Daha düşük maliyet, daha çok görünürlük" },
  },
  {
    id: "sales",
    question: {
      en: "Would you like to watch your sales climb, month after month?",
      tr: "Satışlarınızın her ay biraz daha yükseldiğini görmek ister misiniz?",
    },
    yes: { en: "Yes, that's the goal", tr: "Evet, hedefim bu" },
    other: { en: "Step by step suits me", tr: "Adım adım büyümek de olur" },
    goal: { en: "Growing sales", tr: "Artan satışlar" },
  },
  {
    id: "night",
    question: {
      en: "What if your customers got an answer even while you sleep?",
      tr: "Siz uyurken bile müşterilerinize cevap veren bir ekibiniz olsa?",
    },
    yes: { en: "I'd love that", tr: "Harika olurdu" },
    other: { en: "I'm curious how", tr: "Nasıl olur, merak ediyorum" },
    goal: { en: "Customers answered around the clock", tr: "Müşterilere gece gündüz cevap" },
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

/** The goals they said yes to, in their language (for the summary). */
export function goalsOf(a: HookAnswers, lang: "en" | "tr"): string[] {
  return hooks.filter((h) => a[h.id]).map((h) => h.goal[lang]);
}
