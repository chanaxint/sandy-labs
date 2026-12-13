/**
 * Before "Let's build your brand" (owner's brief, December 2026): one screen, "What matters
 * for your brand?", with three wishes a business owner has, each a card with a small moving
 * picture (components/site/StartHooks.tsx). They pick one, several, all or none, then go on:
 * no "no" to press, no forced "yes" (chosen over yes/no questions after research on
 * confirmshaming). The wishes chosen come back as lines of their brand; they promise no numbers.
 * Kept on this device with the start flow.
 */
import type { Localized } from "@/lib/i18n/types";

export type HookId = "costs" | "sales" | "night";

export const hooks: { id: HookId; wish: Localized; goal: Localized }[] = [
  {
    id: "costs",
    wish: { en: "Spend less, be seen more", tr: "Maliyetlerim düşsün, görünürlüğüm artsın" },
    goal: { en: "Lower costs, more visibility", tr: "Daha düşük maliyet, daha çok görünürlük" },
  },
  {
    id: "sales",
    wish: { en: "Sales that climb a little every month", tr: "Satışlarım her ay biraz daha yükselsin" },
    goal: { en: "Growing sales", tr: "Artan satışlar" },
  },
  {
    id: "night",
    wish: { en: "Customers answered even while I sleep", tr: "Ben uyurken de müşterilerime cevap verilsin" },
    goal: { en: "Customers answered around the clock", tr: "Müşterilere gece gündüz cevap" },
  },
];

export const hookCopy = {
  title: { en: "What matters for your brand?", tr: "Markanız için neler önemli?" },
  hint: { en: "Pick one, a few or all of them.", tr: "Birini, birkaçını ya da hepsini seçin." },
  goOn: { en: "Continue", tr: "Devam et" },
  goalsRow: { en: "What you want", tr: "İstedikleriniz" },
  other: { en: "Something else", tr: "Başka bir şey" },
  otherNote: { en: "In your own words", tr: "Kendi cümlelerinizle" },
  otherLabel: { en: "What matters to you? In your own words", tr: "Sizin için ne önemli? Kendi cümlelerinizle" },
  otherPlaceholder: { en: "e.g. a name people remember", tr: "ör. akılda kalan bir isim" },
} satisfies Record<string, Localized>;

/** The wishes picked, and "Something else" (`otherOn`) in their own words (`other`). */
export type HookAnswers = Partial<Record<HookId, boolean>> & { otherOn?: boolean; other?: string };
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

/** The wishes they picked, in their language. */
export function goalsOf(a: HookAnswers, lang: "en" | "tr"): string[] {
  const own = a.otherOn ? a.other?.trim() : "";
  return [...hooks.filter((h) => a[h.id]).map((h) => h.goal[lang]), ...(own ? [own] : [])];
}

/** The wishes they picked, as they were put to them, and their own words. */
export function wishesOf(a: HookAnswers, lang: "en" | "tr"): string[] {
  const own = a.otherOn ? a.other?.trim() : "";
  return [...hooks.filter((h) => a[h.id]).map((h) => h.wish[lang]), ...(own ? [own.slice(0, 80)] : [])];
}
