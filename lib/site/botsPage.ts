/** The bots page's own words (/bots, components/bots-page/BotsPage.tsx). */
import type { Localized } from "@/lib/i18n/types";

export const botsPageCopy = {
  eyebrow: { en: "Business bots", tr: "İş botları" },
  title: { en: "The routine work, handed to bots.", tr: "Rutin işler botlara geçsin." },
  titleNamed: { en: "{name}'s routine work, handed to bots.", tr: "{name} için rutin işler botlara geçsin." },
  lede: {
    en: "Ready-made bots that take the repeating office work off your hands, so time and money stay with you. Each is set up with your own files and rules.",
    tr: "Tekrar eden ofis işlerini üstlenen hazır botlar; zaman ve para size kalsın. Her biri sizin dosyalarınız ve kurallarınızla kurulur.",
  },
  talk: { en: "Talk to us", tr: "Bize ulaşın" },
  edit: { en: "Edit answers", tr: "Cevapları düzenle" },
} satisfies Record<string, Localized>;
