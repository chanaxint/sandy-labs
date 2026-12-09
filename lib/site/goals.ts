/**
 * "What does your brand need?" on the start screen, in plain words (owner's brief, December
 * 2026: no bundles to compare there). Each answer stands for a plan behind the scenes
 * (lib/ecosystem/plans.ts), so the website steps and the account import keep working;
 * "Something else" is their own words and no plan.
 */
import type { Localized } from "@/lib/i18n/types";
import type { StartChoice } from "@/lib/site/start";

export type NeedGoal = "preferred" | "costs" | "website" | "other";

export const needGoals: { id: NeedGoal; label: Localized; about: Localized; choice: StartChoice | null }[] = [
  {
    id: "preferred",
    label: { en: "A brand people choose first", tr: "Tercih edilen bir marka" },
    about: { en: "Remembered, recommended, picked before the others.", tr: "Akılda kalan, önerilen, rakiplerden önce seçilen." },
    choice: { kind: "bundle", id: "growth" },
  },
  {
    id: "costs",
    label: { en: "Lower my costs", tr: "Maliyetlerim düşsün" },
    about: { en: "The repeating work handed to automations: time and money back.", tr: "Tekrar eden işler otomasyona geçsin; zaman ve para size kalsın." },
    choice: { kind: "single", id: "flow" },
  },
  {
    id: "website",
    label: { en: "A website", tr: "Bir web sitesi" },
    about: { en: "One that carries the brand and turns visitors into customers.", tr: "Markanızı taşıyan, ziyaretçiyi müşteriye çeviren bir site." },
    choice: { kind: "single", id: "sites" },
  },
  {
    id: "other",
    label: { en: "Something else", tr: "Diğer" },
    about: { en: "Tell us in your own words.", tr: "Aklınızdakini kendi cümlelerinizle yazın." },
    choice: null,
  },
];

export const goalCopy = {
  otherLabel: { en: "What do you need?", tr: "Neye ihtiyacınız var?" },
  otherPlaceholder: { en: "e.g. More customers from Instagram", tr: "ör. Instagram'dan daha çok müşteri" },
  continue: { en: "Continue", tr: "Devam et" },
} satisfies Record<string, Localized>;

/** The words for what they chose (the summary, the forming brand). */
export function goalLabel(goal: NeedGoal | null | undefined, other: string, lang: "en" | "tr"): string | undefined {
  if (!goal) return undefined;
  if (goal === "other") return other.trim() || needGoals[3].label[lang];
  return needGoals.find((g) => g.id === goal)?.label[lang];
}
