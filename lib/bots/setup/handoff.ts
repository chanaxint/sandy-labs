/**
 * The end of a set's setup, until accounts and the bot engine are connected
 * (docs/business-bots-platform.md): the answers are kept on this device, each bot's under its
 * own key (lib/bots/setup/store.ts, ready for the account import), and the customer sends a
 * short note to Sandy Labs through the contact page, which works the day it is connected.
 */
import { botSetups } from "@/lib/bots/setup";
import { split } from "@/lib/bots/setup/combine";
import { str } from "@/lib/bots/setup/read";
import { loadSetup, saveSetup } from "@/lib/bots/setup/store";
import type { Answers } from "@/lib/bots/setup/types";
import type { Localized } from "@/lib/i18n/types";

export const handoffCopy = {
  body: {
    en: "Your answers are saved on this device. Accounts and the bot engine aren't connected yet: send us a note and we'll switch your bots on with you, trying each one on your own documents first.",
    tr: "Cevaplarınız bu cihazda kayıtlı. Hesaplar ve bot motoru henüz bağlı değil: bize bir not gönderin, botlarınızı sizinle birlikte, önce kendi belgelerinizle deneyerek açalım.",
  },
  send: { en: "Send to Sandy Labs", tr: "Sandy Labs'e gönder" },
  files: {
    en: "Files (price lists, documents, a sales sheet) are added once your workspace opens.",
    tr: "Dosyalar (fiyat listesi, belgeler, satış tablosu) çalışma alanınız açılınca eklenir.",
  },
  back: { en: "Back to the bots", tr: "Botlara dön" },
  none: { en: "No bot was chosen.", tr: "Bir bot seçilmedi." },
} satisfies Record<string, Localized>;

/** The setup page for these bots. */
export function setupHref(bots: string[]): string {
  return `/bots/setup?${new URLSearchParams({ bots: bots.join(",") })}`;
}

/** Each bot's answers kept under its own key (what the account import reads later). */
export function keepEach(bots: string[], a: Answers) {
  const each = split(bots, a);
  for (const b of bots) saveSetup(b, { answers: each[b], at: null, done: true });
}

/** Answers saved by bots set up before, as one set's answers. */
export function savedEach(bots: string[]): Record<string, Answers> {
  return Object.fromEntries(bots.map((b) => [b, loadSetup(b).answers]));
}

/** The short note for the contact page (at most 600 characters). */
export function setupMessage(bots: string[], a: Answers, lang: "en" | "tr"): string {
  const names = bots.map((b) => botSetups[b]?.name[lang]).filter(Boolean).join(", ");
  const who = [str(a, "name"), str(a, "phone")].filter(Boolean).join(", ");
  const text =
    lang === "tr"
      ? `Bot kurulumumu hazırladım: ${names}.${who ? ` İşletme: ${who}.` : ""} Cevaplarım cihazımda kayıtlı; botları açmak için bana dönebilir misiniz?`
      : `I've set up my bots: ${names}.${who ? ` Business: ${who}.` : ""} My answers are saved on my device; could you get back to me to switch them on?`;
  return text.slice(0, 600);
}

/** The start screen's industries (lib/site/create.ts) in the setup's words (shared.ts). */
const sectorFromStart: Record<string, string> = { fashion: "retail", beauty: "beauty", health: "clinic", food: "food", ecommerce: "retail" };

/**
 * What the start screen already told us (lib/site/start.ts draft): the brand's name and its
 * industry ("other" in their own words). These are not asked again; the review still lists
 * them, with Edit.
 */
export function fromStart(d: { brand?: { name?: string }; sector?: string | null; sectorOther?: string }): Answers {
  const out: Answers = {};
  const name = d.brand?.name?.trim();
  if (name) out.name = name;
  const sector = d.sector === "other" ? d.sectorOther?.trim() : d.sector ? sectorFromStart[d.sector] : "";
  if (sector) out.sector = sector;
  return out;
}

export const greetCopy = {
  hello: { en: "Hello, {name}.", tr: "Merhaba {name}." },
  helloAnon: { en: "Hello.", tr: "Merhaba." },
  known: { en: "From your first answers we already know:", tr: "İlk cevaplarınızdan bunları biliyoruz:" },
  nameLabel: { en: "Name", tr: "Ad" },
  sectorLabel: { en: "Industry", tr: "Sektör" },
  rest: { en: "So we won't ask them again.", tr: "Onları tekrar sormayacağız." },
} satisfies Record<string, Localized>;
