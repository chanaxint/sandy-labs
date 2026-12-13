/**
 * "What does your brand need?" on the start screen, in plain words (owner's brief, December
 * 2026): they pick everything they want (several at once), each a piece of work we do, and
 * "Other" in their own words. Every pick comes back at the end, one by one, in the brand
 * book's package: nothing they asked for is dropped. Behind the scenes the picks map to the
 * services (lib/ecosystem/services.ts) and to a plan (`choiceFor`), for the website steps and
 * the account import.
 */
import type { Localized } from "@/lib/i18n/types";
import type { ServiceId } from "@/lib/ecosystem/services";
import { bundles } from "@/lib/ecosystem/plans";
import type { StartChoice } from "@/lib/site/start";

export type NeedId = "identity" | "social" | "website" | "ads" | "automation" | "other";

export const needs: { id: NeedId; label: Localized; about: Localized; service: ServiceId | null; gets: Localized }[] = [
  {
    id: "identity",
    label: { en: "Logo & brand identity", tr: "Logo ve marka kimliği" },
    about: { en: "Logo, colours, type, the brand's story and voice.", tr: "Logo, renkler, yazı karakteri, markanın hikâyesi ve dili." },
    service: "presence",
    gets: { en: "Logo, colours, type, story and voice", tr: "Logo, renkler, yazı karakteri, hikâye ve marka dili" },
  },
  {
    id: "website",
    label: { en: "A website", tr: "Web sitesi" },
    about: { en: "One that carries the brand and turns visitors into customers.", tr: "Markanızı taşıyan, ziyaretçiyi müşteriye çeviren bir site." },
    service: "sites",
    gets: { en: "Your website", tr: "Web siteniz" },
  },
  {
    id: "social",
    label: { en: "Social media content", tr: "Sosyal medya içerikleri" },
    about: { en: "Posts and visuals in the brand's own look and voice.", tr: "Markanın kendi görünüşü ve diliyle paylaşımlar ve görseller." },
    service: "presence",
    gets: { en: "Social media content", tr: "Sosyal medya içerikleri" },
  },
  {
    id: "ads",
    label: { en: "Ads & being found", tr: "Reklam ve bulunurluk" },
    about: { en: "Ad creatives, funnels, SEO: found and chosen.", tr: "Reklam kreatifleri, funnel'lar, SEO: bulunun ve seçilin." },
    service: "reach",
    gets: { en: "Ad creatives, funnels and SEO", tr: "Reklam kreatifleri, funnel'lar ve SEO" },
  },
  {
    id: "automation",
    // Sold by what it gives, not what it is (owner's brief, December 2026).
    label: { en: "Work that runs while I sleep", tr: "Ben uyurken işlerim yürüsün" },
    about: { en: "Invoices, payments, customer messages: handed to bots.", tr: "Faturalar, ödemeler, müşteri mesajları botlara devredilsin." },
    service: "flow",
    gets: { en: "Automations for your repeating work", tr: "Tekrar eden işleriniz için otomasyonlar" },
  },
  {
    id: "other",
    label: { en: "Other", tr: "Diğer" },
    about: { en: "Tell us in your own words.", tr: "Aklınızdakini kendi cümlelerinizle yazın." },
    service: null,
    gets: { en: "Something else", tr: "Başka bir şey" },
  },
];

export const goalCopy = {
  hint: { en: "Pick everything you want.", tr: "İstediklerinizin hepsini seçin." },
  otherLabel: { en: "What do you need?", tr: "Neye ihtiyacınız var?" },
  otherPlaceholder: { en: "e.g. More customers from Instagram", tr: "ör. Instagram'dan daha çok müşteri" },
  continue: { en: "Continue", tr: "Devam et" },
} satisfies Record<string, Localized>;

/** The services their picks call for, in the order of `needs`. */
export function servicesFor(picked: readonly NeedId[]): ServiceId[] {
  const out: ServiceId[] = [];
  for (const n of needs) if (picked.includes(n.id) && n.service && !out.includes(n.service)) out.push(n.service);
  return out;
}

/** A plan for the account import: the one service, or the smallest bundle holding them all. */
export function choiceFor(picked: readonly NeedId[]): StartChoice | null {
  const svc = servicesFor(picked);
  if (svc.length === 0) return null;
  if (svc.length === 1) return { kind: "single", id: svc[0] };
  const fit = bundles.find((b) => svc.every((s) => b.services.includes(s)));
  return fit ? { kind: "bundle", id: fit.id } : null;
}

/** Only the repeating work handed over: the start screen ends on the bots page. */
export function automationOnly(picked: readonly NeedId[]): boolean {
  return picked.includes("automation") && picked.every((n) => n === "automation" || n === "other");
}

/** An older draft's single answer, as picks. */
export function needsFromGoal(goal: string | null | undefined): NeedId[] {
  if (goal === "preferred") return ["identity", "website", "social", "ads"];
  if (goal === "costs") return ["automation"];
  if (goal === "website") return ["website"];
  if (goal === "other") return ["other"];
  return [];
}

/** Their picks in words ("Other" as they wrote it). */
export function needLabels(picked: readonly NeedId[], other: string, lang: "en" | "tr"): string[] {
  return needs
    .filter((n) => picked.includes(n.id))
    .map((n) => (n.id === "other" ? other.trim() : n.label[lang]))
    .filter(Boolean);
}
