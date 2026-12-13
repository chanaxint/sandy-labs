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
