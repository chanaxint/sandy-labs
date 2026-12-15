/**
 * The brand's identity on the start screen (owner's brief, December 2026): two questions for
 * a brand (who it speaks to, how it should feel), one for "Lower my costs" (which work eats
 * their time, mapped to the ready-made bots), the brand book at the end (logo draft, colours,
 * story, vision, positioning; the story written by the AI from their own words, app/api/
 * brand-story) and the package made for them from everything they chose. No prices.
 */
import { z } from "zod";
import { designStyles, siteTypes, type DesignStyle } from "@/lib/site/create";
import type { HookAnswers } from "@/lib/site/hooks";
import type { Localized } from "@/lib/i18n/types";
import { chosenServices, type StartDraft } from "@/lib/site/start";
import { services, type ServiceId } from "@/lib/ecosystem/services";
import { businessBots } from "@/lib/ecosystem/bots";
import { automationOnly, needs } from "@/lib/site/goals";

type Lang = "en" | "tr";

/** Who the brand speaks to (pick any). */
export const audiences = [
  { id: "young", icon: "sparkles", label: { en: "Young people", tr: "Gençler" } },
  { id: "families", icon: "home", label: { en: "Families", tr: "Aileler" } },
  { id: "professionals", icon: "briefcase", label: { en: "Working professionals", tr: "Çalışan profesyoneller" } },
  { id: "businesses", icon: "building", label: { en: "Other businesses", tr: "Diğer işletmeler" } },
  { id: "local", icon: "map", label: { en: "The neighbourhood", tr: "Mahalle ve çevre" } },
  // "Other": in their own words (`StartDraft.audienceOther`).
  { id: "other", icon: "pen", label: { en: "Other", tr: "Diğer" } },
] as const satisfies readonly { id: string; icon: string; label: Localized }[];

/** Who the brand speaks to, in words: the cards they picked, and "Other" as they wrote it. */
export function audienceLabels(draft: StartDraft, lang: Lang): string[] {
  const picked = draft.audience ?? [];
  const labels: string[] = audiences.filter((a) => a.id !== "other" && picked.includes(a.id)).map((a) => a.label[lang]);
  const own = draft.audienceOther?.trim();
  if (picked.includes("other") && own) labels.push(own);
  return labels;
}

/** How the brand should feel (pick one): it also sets the brand book's look when no website style was chosen. */
export const feels = [
  { id: "warm", icon: "sun", label: { en: "Warm", tr: "Sıcak" }, note: { en: "Close, friendly", tr: "Yakın, samimi" }, style: "cinematic" },
  { id: "trust", icon: "shield", label: { en: "Trustworthy", tr: "Güvenilir" }, note: { en: "Steady, clear", tr: "Sağlam, net" }, style: "modern" },
  { id: "bold", icon: "zap", label: { en: "Bold", tr: "Cesur" }, note: { en: "Stands out", tr: "Göze çarpan" }, style: "3d" },
  { id: "calm", icon: "leaf", label: { en: "Calm", tr: "Sade" }, note: { en: "Quiet, simple", tr: "Sakin, yalın" }, style: "minimal" },
  { id: "premium", icon: "crown", label: { en: "Premium", tr: "Lüks" }, note: { en: "Refined", tr: "Seçkin" }, style: "cinematic" },
  { id: "playful", icon: "smile", label: { en: "Playful", tr: "Eğlenceli" }, note: { en: "Light, colourful", tr: "Neşeli, renkli" }, style: "playful" },
] as const satisfies readonly { id: string; icon: string; label: Localized; note: Localized; style: DesignStyle }[];

/** "Other" for the feel: in their own words (`StartDraft.feelOther`); the look then follows the default. */
export const feelOther = { id: "other", icon: "pen", label: { en: "Other", tr: "Diğer" }, note: { en: "In your own words", tr: "Kendi cümlelerinizle" } };

/** How the brand should feel, in words: the card they picked, or "Other" as they wrote it. */
export function feelLabel(draft: StartDraft, lang: Lang): string {
  if (draft.feel === "other") return draft.feelOther?.trim() ?? "";
  return feels.find((f) => f.id === draft.feel)?.label[lang] ?? "";
}

/** The work that eats their time ("Lower my costs"), each the job of one ready-made bot. */
export const tasks = [
  { bot: "invoices", icon: "receipt", label: { en: "Typing in invoices", tr: "Fatura girmek" } },
  { bot: "collections", icon: "wallet", label: { en: "Chasing payments", tr: "Alacak takibi" } },
  { bot: "quotes", icon: "file", label: { en: "Writing quotes", tr: "Teklif hazırlamak" } },
  { bot: "reports", icon: "chart", label: { en: "Putting reports together", tr: "Rapor çıkarmak" } },
  { bot: "orders", icon: "boxes", label: { en: "Working out what to order", tr: "Ne kadar sipariş vereceğimi hesaplamak" } },
  { bot: "assistant", icon: "message", label: { en: "Keeping up with customer messages", tr: "Müşteri mesajlarına yetişmek" } },
  { bot: "knowledge", icon: "book", label: { en: "The team's same old questions", tr: "Ekibin hep aynı soruları" } },
  { bot: "products", icon: "tag", label: { en: "Writing product copy", tr: "Ürün metinleri yazmak" } },
  { bot: "grants", icon: "landmark", label: { en: "Grant applications", tr: "Destek başvuruları" } },
  { bot: "website", icon: "globe", label: { en: "Keeping a website", tr: "Web sitesi yapmak" } },
  { bot: "emails", icon: "mail", label: { en: "Writing e-mails to customers", tr: "Müşterilere e-posta yazmak" } },
  { bot: "content", icon: "calendar", label: { en: "Planning social media content", tr: "Sosyal medya içeriği planlamak" } },
  { bot: "creatives", icon: "megaphone", label: { en: "Coming up with ads", tr: "Reklam fikri bulmak" } },
] as const satisfies readonly { bot: string; icon: string; label: Localized }[];

export const identityCopy = {
  audienceTitle: { en: "Who is your brand for?", tr: "Markanız kimlere hitap ediyor?" },
  audienceTitleNamed: { en: "Who is {name} for?", tr: "{name} kimlere hitap ediyor?" },
  feelTitle: { en: "How should your brand feel?", tr: "Markanız nasıl hissettirsin?" },
  feelTitleNamed: { en: "How should {name} feel?", tr: "{name} nasıl hissettirsin?" },
  tasksTitle: { en: "Which work takes most of your time?", tr: "En çok hangi işler vaktinizi alıyor?" },
  pickAny: { en: "Pick any that fit.", tr: "Uyanların hepsini seçin." },
  audienceOtherLabel: { en: "Who else? In your own words", tr: "Başka kimler? Kendi cümlelerinizle" },
  audienceOtherPlaceholder: { en: "e.g. students, pet owners, tourists", tr: "ör. öğrenciler, evcil hayvan sahipleri, turistler" },
  feelOtherLabel: { en: "How should it feel? In your own words", tr: "Nasıl hissettirsin? Kendi cümlelerinizle" },
  feelOtherPlaceholder: { en: "e.g. honest and a little nostalgic", tr: "ör. dürüst ve biraz nostaljik" },
  pickOne: { en: "Pick the one closest to it.", tr: "En yakın olanı seçin." },
  goOn: { en: "Continue", tr: "Devam et" },
  back: { en: "Back", tr: "Geri" },
  // The brand book
  book: { en: "Brand book", tr: "Marka kitabı" },
  logo: { en: "Logo draft", tr: "Logo taslağı" },
  colours: { en: "Colours", tr: "Renkler" },
  type: { en: "Type", tr: "Yazı" },
  story: { en: "Story", tr: "Hikâye" },
  vision: { en: "Vision", tr: "Vizyon" },
  positioning: { en: "Where it stands", tr: "Konumu" },
  speaksTo: { en: "Speaks to", tr: "Hitap ettiği" },
  feelsLike: { en: "Feels", tr: "Hissi" },
  website: { en: "Website", tr: "Web sitesi" },
  wants: { en: "What you want", tr: "İstedikleriniz" },
  ownSite: { en: "Your kind of site", tr: "İstediğiniz site" },
  ownStyle: { en: "Your look", tr: "İstediğiniz görünüm" },
  ownSiteNote: {
    en: "Shown here on the closest template; the site itself will be built to your words.",
    tr: "Burada en yakın şablonda gösteriliyor; sitenin kendisi sizin tarifinize göre kurulacak.",
  },
  writing: { en: "Your story is being written…", tr: "Hikâyeniz yazılıyor…" },
  ownWords: { en: "In your own words", tr: "Kendi cümlelerinizle" },
  aiOff: {
    en: "The story is written by our assistant once it's connected; for now, your own words stand here.",
    tr: "Hikâyeyi asistanımız bağlandığında yazacak; şimdilik burada kendi cümleleriniz duruyor.",
  },
  aiFailed: { en: "The story couldn't be written just now; your own words stand here.", tr: "Hikâye şu an yazılamadı; burada kendi cümleleriniz duruyor." },
  nothingWritten: { en: "Write a few lines about your brand and the story grows from them.", tr: "Markanız hakkında birkaç satır yazın, hikâye onlardan büyüsün." },
  draftNote: { en: "A draft from your answers, to shape together.", tr: "Cevaplarınızdan bir taslak; birlikte şekillendireceğiz." },
  package: { en: "Your package", tr: "Size özel paket" },
  packageNote: {
    en: "Put together from your answers. Pricing announced at launch.",
    tr: "Cevaplarınızdan hazırlandı. Fiyatlar lansmanda açıklanacak.",
  },
  suggested: { en: "suggested", tr: "önerilen" },
  // The bots page
  taskOther: { en: "Other work", tr: "Başka bir iş" },
  taskOtherNote: { en: "A bot built just for it, priced separately", tr: "Size özel bir bot, ücreti ayrıca belirlenir" },
  taskOtherLabel: { en: "Which work? In your own words", tr: "Hangi iş? Kendi cümlelerinizle" },
  taskOtherPlaceholder: { en: "e.g. matching bank payments to orders", tr: "ör. banka ödemelerini siparişlerle eşleştirmek" },
  customBot: { en: "A bot built for you", tr: "Size özel bot" },
  customBotNote: { en: "priced separately", tr: "ücreti ayrıca belirlenir" },
  watchBots: { en: "Watch your bots at work", tr: "Botlarınızın çalışmasını izleyin" },
  yourPick: { en: "You picked this", tr: "Sizin seçtiğiniz" },
} satisfies Record<string, Localized>;

/** The look of the brand book: the website style if chosen, otherwise the feel's. */
export function bookStyle(draft: StartDraft, fallback: DesignStyle): DesignStyle {
  if (draft.style) return draft.style;
  return feels.find((f) => f.id === draft.feel)?.style ?? fallback;
}

/** One line of the package: `id` names what it answers (a need, a bot, a suggestion). */
export type PackageItem = { id: string; name: string; suggested: boolean };

/**
 * What the package holds: every need they picked, one by one, with what it brings (their own
 * kind and look of website included), the bots for the work they named, then what their
 * wishes suggest on top (marked "suggested"). Nothing they picked is left out.
 */
export function packageFor(draft: StartDraft, wishes: HookAnswers, lang: Lang): PackageItem[] {
  const items: PackageItem[] = [];
  const svcName = (id: ServiceId | null) => services.find((x) => x.id === id)?.name;
  const picked = draft.needs ?? [];
  if (!draft.needs) {
    // An older draft (the start flow's plan): its services.
    for (const id of chosenServices(draft.choice)) {
      const s = services.find((x) => x.id === id);
      if (s) items.push({ id: s.id, name: `${s.name}: ${s.tagline[lang]}`, suggested: false });
    }
  }
  for (const n of needs) {
    if (!picked.includes(n.id)) continue;
    if (n.id === "other") {
      const own = draft.needOther?.trim();
      if (own) items.push({ id: "other", name: `“${own}”`, suggested: false });
      continue;
    }
    let detail = n.gets[lang];
    if (n.id === "website") {
      const kind = draft.site ? siteTypes[draft.site].label[lang] : draft.siteOwn ? draft.siteOther?.trim() : "";
      const look = draft.style ? designStyles.find((d) => d.id === draft.style)?.label[lang] : draft.styleOwn ? draft.styleOther?.trim() : "";
      detail = [kind, look].filter(Boolean).join(", ") || detail;
    }
    items.push({ id: n.id, name: `${svcName(n.service)} · ${n.label[lang]}: ${detail}`, suggested: false });
  }
  // The work they named: each its bot.
  const asked = draft.tasks ?? [];
  for (const b of businessBots) if (asked.includes(b.id)) items.push({ id: `bot:${b.id}`, name: b.name[lang], suggested: false });
  // Work no ready-made bot does: a bot built for it, at an extra cost (set with them, never invented).
  const own = asked.includes("other") ? draft.tasksOther?.trim() : "";
  if (own) items.push({ id: "bot:custom", name: `${identityCopy.customBot[lang]}: “${own}” (${identityCopy.customBotNote[lang]})`, suggested: false });
  // On top, marked as suggestions: a brand book's identity, and what their wishes point to.
  if (draft.needs && !picked.includes("identity") && !automationOnly(picked))
    items.push({ id: "identity", name: `${svcName("presence")} · ${needs[0].label[lang]}: ${needs[0].gets[lang]}`, suggested: true });
  if (draft.needs && wishes.costs && !picked.includes("ads"))
    items.push({ id: "ads", name: `${svcName("reach")} · ${needs[3].label[lang]}: ${needs[3].gets[lang]}`, suggested: true });
  const hinted = new Set<string>();
  if (wishes.night) hinted.add("assistant");
  if (wishes.sales) hinted.add("reports");
  for (const b of businessBots) if (hinted.has(b.id) && !asked.includes(b.id)) items.push({ id: `bot:${b.id}`, name: b.name[lang], suggested: true });
  return items;
}

/** The story the AI writes from the answers (app/api/brand-story). */
export const brandStory = z.object({
  tagline: z.string().min(1).max(90),
  story: z.string().min(1).max(900),
  vision: z.string().min(1).max(300),
  positioning: z.string().min(1).max(300),
});
export type BrandStory = z.infer<typeof brandStory>;

export const storyRequest = z.object({
  lang: z.enum(["en", "tr"]).default("tr"),
  name: z.string().trim().max(60).default(""),
  industry: z.string().trim().max(80).default(""),
  need: z.string().trim().max(200).default(""),
  wishes: z.array(z.string().max(80)).max(6).default([]),
  audience: z.array(z.string().max(60)).max(8).default([]),
  feel: z.string().trim().max(40).default(""),
  brief: z.string().trim().max(4000).default(""),
});
export type StoryRequest = z.infer<typeof storyRequest>;
