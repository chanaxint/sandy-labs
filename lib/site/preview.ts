/**
 * The brand's preview at the end of the start screen (BrandReveal): the lines that pass
 * while it is put together (their own answers, said back), and the website templates it is
 * laid on (SitePreview: one layout per kind of website, dressed in the chosen style, with the
 * industry's own words). Everything here is a preview made on the visitor's device from
 * their answers; nothing is sent or built anywhere.
 */
import type { Localized } from "@/lib/i18n/types";
import { designStyles, sectors, siteTypes, type DesignStyle, type SiteType } from "@/lib/site/create";
import { needGoals } from "@/lib/site/goals";
import { audienceLabels, feels } from "@/lib/site/identity";
import { goalsOf, type HookAnswers } from "@/lib/site/hooks";
import { chosenServices, type StartDraft } from "@/lib/site/start";

type Lang = "en" | "tr";

export const revealCopy = {
  building: { en: "Building your brand", tr: "Markanız oluşturuluyor" },
  measuring: { en: "Measuring it up…", tr: "Ölçülüp biçiliyor…" },
  reading: { en: "Writing your story…", tr: "Hikâyeniz yazılıyor…" },
  almost: { en: "Almost ready…", tr: "Neredeyse hazır…" },
  ready: { en: "Ready.", tr: "Hazır." },
  readyTitle: { en: "Your brand is ready.", tr: "Markanız hazır." },
  preview: { en: "Preview", tr: "Önizleme" },
  openFull: { en: "Full screen", tr: "Tam ekran" },
  closeFull: { en: "Close", tr: "Kapat" },
  brandBoard: { en: "Your brand", tr: "Markanız" },
  palette: { en: "Colours", tr: "Renkler" },
  type: { en: "Type", tr: "Yazı" },
} satisfies Record<string, Localized>;

/** What they asked for, said back while the brand is put together (in order). */
export function revealLines(draft: StartDraft, hookAnswers: HookAnswers, lang: Lang): string[] {
  const lines = [`${revealCopy.building[lang]}…`, revealCopy.measuring[lang]];
  for (const g of goalsOf(hookAnswers, lang)) lines.push(g);
  const goal = needGoals.find((g) => g.id === draft.needGoal);
  if (goal?.id === "website") lines.push(lang === "tr" ? "Bir web sitesi istediniz" : "You asked for a website");
  else if (goal?.id === "preferred") lines.push(lang === "tr" ? "Tercih edilen bir marka istediniz" : "You want a brand people choose first");
  else if (goal?.id === "costs") lines.push(lang === "tr" ? "Maliyetleriniz düşsün istediniz" : "You want your costs to come down");
  else if (goal?.id === "other" && draft.needOther?.trim()) lines.push(`“${draft.needOther.trim()}”`);
  const industry = industryOf(draft, lang);
  if (industry) lines.push(industry);
  const aud = audienceLabels(draft, lang).map((a) => a.toLocaleLowerCase(lang));
  if (aud.length) lines.push(lang === "tr" ? `${listOf(aud, lang)} için düşünülüyor…` : `Thinking of ${listOf(aud, lang)}…`);
  const feel = feels.find((f) => f.id === draft.feel);
  if (feel) lines.push(lang === "tr" ? `${feel.label.tr} bir duruş veriliyor…` : `Giving it a ${feel.label.en.toLowerCase()} presence…`);
  else if (draft.feel === "other" && draft.feelOther?.trim()) lines.push(`“${draft.feelOther.trim()}”`);
  lines.push(lang === "tr" ? "Logonuz çiziliyor…" : "Drawing your logo…");
  if (hasSite(draft) && draft.site) {
    const kind = siteTypes[draft.site].label[lang];
    lines.push(lang === "tr" ? `${kind} siteniz kuruluyor…` : `Setting up your ${kind.toLowerCase()} site…`);
  } else if (hasSite(draft) && draft.siteOwn && draft.siteOther?.trim()) lines.push(`“${draft.siteOther.trim()}”`);
  const style = designStyles.find((d) => d.id === draft.style);
  if (hasSite(draft) && style) lines.push(lang === "tr" ? `${style.label[lang]} bir görünüm veriliyor…` : `Giving it a ${style.label[lang].toLowerCase()} look…`);
  else if (hasSite(draft) && draft.styleOwn && draft.styleOther?.trim()) lines.push(`“${draft.styleOther.trim()}”`);
  lines.push(revealCopy.reading[lang]);
  const name = draft.brand.name.trim();
  if (name) lines.push(lang === "tr" ? `${name} adı yerleştiriliyor…` : `Putting the name ${name} in place…`);
  return lines;
}

function listOf(items: string[], lang: Lang): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${lang === "tr" ? "ve" : "and"} ${items[items.length - 1]}`;
}

export function industryOf(draft: StartDraft, lang: Lang): string {
  return draft.sector === "other" ? draft.sectorOther.trim() : (sectors.find((s) => s.id === draft.sector)?.label[lang] ?? "");
}

/** Whether a website is part of what they asked for (the preview is a site, else the brand board). */
export function hasSite(draft: StartDraft) {
  return chosenServices(draft.choice).includes("sites");
}

/** A short line for the site's hero: the first sentence of their own words, or the industry's. */
export function taglineOf(draft: StartDraft, lang: Lang): string {
  const own =
    draft.brief
      .trim()
      .split(/(?<=[.!?])\s|\n/)[0]
      ?.trim() ?? "";
  if (own.length >= 12) return own.length > 96 ? `${own.slice(0, 94).trimEnd()}…` : own;
  return (industryWords[draft.sector ?? "other"] ?? industryWords.other).tagline[lang];
}

/** A style's look on the preview: colours, type and corners. */
export type Theme = {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  /** The picture blocks (no photos: soft colour fields). */
  pictures: string[];
  serif: boolean;
  radius: number;
  dark: boolean;
};

export const themes: Record<DesignStyle, Theme> = {
  minimal: {
    bg: "#f7f5f1",
    surface: "#ece7de",
    ink: "#1d1b17",
    muted: "#6f685c",
    accent: "#1d1b17",
    accentInk: "#f7f5f1",
    pictures: [
      "linear-gradient(160deg,#e8dfd0,#cbbca3)",
      "linear-gradient(200deg,#efe9df,#d8cdbb)",
      "linear-gradient(170deg,#ddd3c3,#b9a88b)",
      "linear-gradient(150deg,#f1ece4,#d6cab6)",
    ],
    serif: true,
    radius: 0,
    dark: false,
  },
  modern: {
    bg: "#ffffff",
    surface: "#f1f3fb",
    ink: "#0e1330",
    muted: "#5a6080",
    accent: "#3b4bd6",
    accentInk: "#ffffff",
    pictures: [
      "linear-gradient(140deg,#c9d1ff,#6d7cf0)",
      "linear-gradient(200deg,#e3e7ff,#9ba7ff)",
      "linear-gradient(160deg,#b8f0e6,#5ec2b0)",
      "linear-gradient(120deg,#ffe2c4,#ffb27a)",
    ],
    serif: false,
    radius: 14,
    dark: false,
  },
  "3d": {
    bg: "#0f1122",
    surface: "#191c33",
    ink: "#eef0ff",
    muted: "#a3a8cc",
    accent: "#a58bff",
    accentInk: "#120c2a",
    pictures: [
      "radial-gradient(circle at 35% 30%,#e3d8ff 0,#a58bff 22%,#4a2fb8 52%,#191c33 75%)",
      "radial-gradient(circle at 60% 35%,#c8f3ff 0,#61c6e8 24%,#1f5d8a 55%,#191c33 78%)",
      "radial-gradient(circle at 40% 40%,#ffd9f0 0,#ff86c8 24%,#8a2d6d 55%,#191c33 78%)",
      "radial-gradient(circle at 55% 30%,#fff0c8 0,#ffcf61 24%,#8a6a1f 55%,#191c33 78%)",
    ],
    serif: false,
    radius: 20,
    dark: true,
  },
  cinematic: {
    bg: "#121316",
    surface: "#1c1d21",
    ink: "#f3ede4",
    muted: "#a49c90",
    accent: "#f2c18d",
    accentInk: "#1c1208",
    pictures: [
      "linear-gradient(180deg,#2a2b45 0%,#c0703a 58%,#f2c18d 72%,#2a2016 100%)",
      "linear-gradient(180deg,#1b2a3a 0%,#466b80 55%,#d9a777 80%,#1a1a1a 100%)",
      "linear-gradient(180deg,#30203a 0%,#8f4f5e 55%,#e9a87c 78%,#1d1512 100%)",
      "linear-gradient(180deg,#14202a 0%,#2f5560 60%,#b8c2a4 82%,#121212 100%)",
    ],
    serif: true,
    radius: 4,
    dark: true,
  },
  playful: {
    bg: "#fff5f8",
    surface: "#ffe4ec",
    ink: "#2b1630",
    muted: "#7a5a80",
    accent: "#ff6f91",
    accentInk: "#ffffff",
    pictures: [
      "linear-gradient(140deg,#ffd166,#ff9f68)",
      "linear-gradient(140deg,#ffb3c7,#ff6f91)",
      "linear-gradient(140deg,#9be7d8,#4cc9b0)",
      "linear-gradient(140deg,#c7b8ff,#8f7bff)",
    ],
    serif: false,
    radius: 24,
    dark: false,
  },
};

/** The look with no style chosen (no website, or not picked yet). */
export const defaultStyle: DesignStyle = "modern";

/** The website kind when they want a site but didn't pick one: the industry's first. */
export const defaultSite: SiteType = "corporate";

type Words = {
  kicker: Localized;
  tagline: Localized;
  items: Localized[];
  cta: Localized;
};

/** Each industry's words on the template: menu, items and the hero's call. */
export const industryWords: Record<string, Words> = {
  fashion: {
    kicker: { en: "New season", tr: "Yeni sezon" },
    tagline: {
      en: "Pieces chosen for how you live.",
      tr: "Yaşadığınız gibi giyinmek için seçilmiş parçalar.",
    },
    items: [
      { en: "Linen shirt", tr: "Keten gömlek" },
      { en: "Oversized jacket", tr: "Oversize ceket" },
      { en: "Midi dress", tr: "Midi elbise" },
      { en: "Leather sneakers", tr: "Deri sneaker" },
    ],
    cta: { en: "Shop the collection", tr: "Koleksiyonu keşfet" },
  },
  beauty: {
    kicker: { en: "Care, made simple", tr: "Bakım, sade ve özenli" },
    tagline: {
      en: "Treatments and products for your own rhythm.",
      tr: "Kendi ritminize uygun bakım ve ürünler.",
    },
    items: [
      { en: "Moisturiser", tr: "Nemlendirici" },
      { en: "Vitamin C serum", tr: "C vitamini serumu" },
      { en: "Facial", tr: "Cilt bakımı" },
      { en: "Manicure", tr: "Manikür" },
    ],
    cta: { en: "Book a visit", tr: "Randevu al" },
  },
  health: {
    kicker: {
      en: "Feel better, step by step",
      tr: "Adım adım daha iyi hissedin",
    },
    tagline: {
      en: "Care from people who listen first.",
      tr: "Önce dinleyen uzmanlardan destek.",
    },
    items: [
      { en: "Pilates", tr: "Pilates" },
      { en: "Physiotherapy", tr: "Fizyoterapi" },
      { en: "Nutrition", tr: "Beslenme danışmanlığı" },
      { en: "Yoga", tr: "Yoga" },
    ],
    cta: { en: "Book a session", tr: "Seans ayırt" },
  },
  food: {
    kicker: { en: "Open today", tr: "Bugün açığız" },
    tagline: {
      en: "Good food, a table waiting for you.",
      tr: "Güzel yemek, sizi bekleyen bir masa.",
    },
    items: [
      { en: "Breakfast plate", tr: "Kahvaltı tabağı" },
      { en: "Fresh pasta", tr: "Ev yapımı makarna" },
      { en: "Filter coffee", tr: "Filtre kahve" },
      { en: "Dessert of the day", tr: "Günün tatlısı" },
    ],
    cta: { en: "Reserve a table", tr: "Masa ayırt" },
  },
  ecommerce: {
    kicker: { en: "Just in", tr: "Yeni gelenler" },
    tagline: {
      en: "Everything you need, delivered to your door.",
      tr: "İhtiyacınız olan her şey, kapınıza kadar.",
    },
    items: [
      { en: "Best sellers", tr: "Çok satanlar" },
      { en: "New arrivals", tr: "Yeni ürünler" },
      { en: "Gift sets", tr: "Hediye setleri" },
      { en: "Everyday picks", tr: "Her gün için" },
    ],
    cta: { en: "Start shopping", tr: "Alışverişe başla" },
  },
  "real-estate": {
    kicker: { en: "Find your place", tr: "Yerinizi bulun" },
    tagline: {
      en: "Homes and spaces, shown as they really are.",
      tr: "Evler ve mekânlar, oldukları gibi.",
    },
    items: [
      { en: "Sea-view flat", tr: "Deniz manzaralı daire" },
      { en: "Villa with garden", tr: "Bahçeli villa" },
      { en: "City-centre office", tr: "Merkezde ofis" },
      { en: "New development", tr: "Yeni proje" },
    ],
    cta: { en: "See the listings", tr: "İlanları gör" },
  },
  tech: {
    kicker: { en: "Built for teams", tr: "Ekipler için" },
    tagline: {
      en: "Less busywork, more of the work that matters.",
      tr: "Daha az angarya, daha çok önemli iş.",
    },
    items: [
      { en: "Automation", tr: "Otomasyon" },
      { en: "Reporting", tr: "Raporlama" },
      { en: "Integrations", tr: "Entegrasyonlar" },
      { en: "Security", tr: "Güvenlik" },
    ],
    cta: { en: "Get started", tr: "Hemen başla" },
  },
  other: {
    kicker: { en: "Welcome", tr: "Hoş geldiniz" },
    tagline: {
      en: "What we do, done with care.",
      tr: "Yaptığımız işi özenle yapıyoruz.",
    },
    items: [
      { en: "Featured", tr: "Öne çıkanlar" },
      { en: "What's new", tr: "Yenilikler" },
      { en: "Most loved", tr: "En sevilenler" },
      { en: "Just for you", tr: "Size özel" },
    ],
    cta: { en: "Get in touch", tr: "Bize ulaşın" },
  },
};

/** The menu and headings each kind of website shows. */
export const siteWords = {
  nav: {
    ecommerce: [
      { en: "Shop", tr: "Mağaza" },
      { en: "New", tr: "Yeni" },
      { en: "About", tr: "Hakkımızda" },
    ],
    corporate: [
      { en: "Services", tr: "Hizmetler" },
      { en: "About", tr: "Hakkımızda" },
      { en: "Contact", tr: "İletişim" },
    ],
    portfolio: [
      { en: "Work", tr: "İşler" },
      { en: "About", tr: "Hakkımızda" },
      { en: "Contact", tr: "İletişim" },
    ],
    booking: [
      { en: "Services", tr: "Hizmetler" },
      { en: "Book", tr: "Randevu" },
      { en: "Contact", tr: "İletişim" },
    ],
    landing: [
      { en: "Why us", tr: "Neden biz" },
      { en: "How it works", tr: "Nasıl çalışır" },
      { en: "Contact", tr: "İletişim" },
    ],
  } satisfies Record<SiteType, Localized[]>,
  cart: { en: "Cart", tr: "Sepet" },
  featured: { en: "Featured", tr: "Öne çıkanlar" },
  services: { en: "What we offer", tr: "Neler sunuyoruz" },
  about: { en: "About us", tr: "Hakkımızda" },
  work: { en: "Selected work", tr: "Seçili işler" },
  book: { en: "Book online", tr: "Online randevu" },
  date: { en: "Date", tr: "Tarih" },
  time: { en: "Time", tr: "Saat" },
  service: { en: "Service", tr: "Hizmet" },
  why: { en: "Why people choose us", tr: "Neden bizi seçiyorlar" },
  contact: { en: "Let's talk", tr: "Konuşalım" },
  write: { en: "Write to us", tr: "Bize yazın" },
} satisfies Record<string, Localized | Record<string, Localized[]>>;
