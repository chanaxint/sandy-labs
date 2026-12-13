/**
 * The bots page's packages (owner's brief, December 2026: sets by the work they take off the
 * owner's shoulders, each with a line that speaks to the feeling, not the feature). Prices are
 * not set: every card says "Pricing announced at launch" (lib/ecosystem/plans.ts `pricePending`),
 * never a number. "Let's start" opens the contact page with the set written in, the one path
 * that works today (no accounts, checkout or bot engine yet: docs/business-bots-platform.md).
 */
import type { Localized } from "@/lib/i18n/types";
import { businessBots } from "@/lib/ecosystem/bots";

export type BotPackage = { id: string; name: Localized; feeling: Localized; bots: string[] };

export const botPackages: BotPackage[] = [
  {
    id: "money",
    name: { en: "Money matters", tr: "Para işleri" },
    feeling: { en: "Your evenings back from the paperwork.", tr: "Akşamlarınız evraktan kurtulsun." },
    bots: ["invoices", "collections", "quotes", "reports"],
  },
  {
    id: "people",
    name: { en: "Customers & team", tr: "Müşteri ve ekip" },
    feeling: { en: "No one waits for an answer, even at 2 a.m.", tr: "Gece 2'de bile kimse cevapsız kalmasın." },
    bots: ["assistant", "knowledge"],
  },
  {
    id: "growth",
    name: { en: "Sales & growth", tr: "Satış ve büyüme" },
    feeling: { en: "Time to sell, not to write.", tr: "Yazmaya değil, satmaya vakit kalsın." },
    bots: ["products", "grants", "reports"],
  },
  {
    id: "all",
    name: { en: "All eight", tr: "Hepsi bir arada" },
    feeling: { en: "The whole back office, working while you sleep.", tr: "Bütün arka ofis, siz uyurken çalışsın." },
    bots: businessBots.map((b) => b.id),
  },
];

export const botPackagesCopy = {
  eyebrow: { en: "Packages", tr: "Paketler" },
  fits: { en: "Fits what you picked", tr: "Seçtiklerinize uyuyor" },
  yours: { en: "you picked", tr: "seçtiniz" },
  start: { en: "Let's start with this set", tr: "Bu setle başlayalım" },
  custom: { en: "A bot built for you", tr: "Size özel bot" },
  customFeeling: { en: "The work no ready-made bot does, handed over too.", tr: "Hiçbir hazır botun yapmadığı iş de devredilsin." },
  customNote: {
    en: "Tell us the work; we shape the bot with you. Priced separately.",
    tr: "İşi anlatın; botu sizinle birlikte şekillendirelim. Ücreti ayrıca belirlenir.",
  },
  customYours: { en: "You wrote", tr: "Yazdığınız" },
  customStart: { en: "Tell us the work", tr: "İşi anlatın" },
  build: { en: "Build your own set", tr: "Kendi setinizi kurun" },
  buildFeeling: { en: "Only the bots your work needs.", tr: "Sadece işinizin ihtiyacı olan botlar." },
  buildHint: {
    en: "Tap the bots you want; the ones you picked on the start screen are already in.",
    tr: "İstediğiniz botlara dokunun; başlangıçta seçtikleriniz zaten içinde.",
  },
  buildCount: { en: "bots in your set", tr: "bot setinizde" },
  buildEmpty: { en: "Pick at least one bot", tr: "En az bir bot seçin" },
  buildStart: { en: "Start with my set", tr: "Setimle başlayalım" },
  setup: {
    en: "Set up together with your own documents, and tried on them before you start.",
    tr: "Sizin belgelerinizle birlikte kurulur, başlamadan önce onlarla denenir.",
  },
} satisfies Record<string, Localized>;

/** The contact page with the set written in (topic SandyFlow). */
export function startHref(message: string): string {
  return `/contact?${new URLSearchParams({ topic: "flow", about: message.slice(0, 600) })}`;
}

/** What the contact message says for a set. */
export function setMessage(p: BotPackage, lang: "en" | "tr"): string {
  const names = businessBots.filter((b) => p.bots.includes(b.id)).map((b) => b.name[lang]);
  return lang === "tr"
    ? `"${p.name.tr}" setiyle başlamak istiyorum: ${names.join(", ")}.`
    : `I'd like to start with the "${p.name.en}" set: ${names.join(", ")}.`;
}

/** What the contact message says for a set they put together themselves. */
export function ownSetMessage(ids: string[], lang: "en" | "tr"): string {
  const names = businessBots.filter((b) => ids.includes(b.id)).map((b) => b.name[lang]);
  return lang === "tr"
    ? `Kendi setimle başlamak istiyorum: ${names.join(", ")}.`
    : `I'd like to start with my own set: ${names.join(", ")}.`;
}

/** What the contact message says for a bot built for them. */
export function customMessage(work: string, lang: "en" | "tr"): string {
  const w = work.trim();
  if (lang === "tr") return w ? `Şu iş için size özel bir bot istiyorum: ${w}` : "Size özel bir bot istiyorum. İş şu: ";
  return w ? `I'd like a bot built for this work: ${w}` : "I'd like a bot built for my business. The work: ";
}

/** The smallest set holding all the work they picked; "all" when it spreads over several. */
export function bestFit(picked: string[]): string | null {
  const ready = picked.filter((t) => businessBots.some((b) => b.id === t));
  if (!ready.length) return null;
  const fits = botPackages.filter((p) => ready.every((t) => p.bots.includes(t))).sort((a, b) => a.bots.length - b.bots.length);
  return fits[0]?.id ?? "all";
}
