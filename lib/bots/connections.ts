/**
 * How each bot reaches the customer's own tools (docs/business-bots-platform.md,
 * "Connections"): the ways that need nothing installed come first and open with the bot
 * engine; the one-click connections follow later. None is working yet: the workspace says so.
 */
import type { BusinessBotId } from "@/lib/bots/ids";
import type { Localized } from "@/lib/i18n/types";

export type BotConnections = { simple: Localized[]; later: Localized[] };

const upload: Localized = { en: "Upload files", tr: "Dosya yükleme" };
const excel: Localized = { en: "Excel upload", tr: "Excel yükleme" };
const brief: Localized = { en: "A short note or a document", tr: "Kısa bir not ya da belge" };
const parasut: Localized = { en: "Paraşüt", tr: "Paraşüt" };

export const botConnections: Record<BusinessBotId, BotConnections> = {
  assistant: {
    simple: [
      { en: "One line of code on your website", tr: "Web sitenize tek satır kod" },
      { en: "A chat link and QR code", tr: "Sohbet bağlantısı ve QR kod" },
    ],
    later: [{ en: "WhatsApp, WordPress, ikas, Shopify", tr: "WhatsApp, WordPress, ikas, Shopify" }],
  },
  // Owner's choice (December 2026): invoices are uploaded on the site's Invoices page; a
  // forwarding address may come later as an extra.
  invoices: {
    simple: [{ en: "Upload on the Invoices page (PDF, photo, e-Fatura XML)", tr: "Faturalar sayfasına yükleme (PDF, fotoğraf, e-Fatura XML)" }],
    later: [parasut, { en: "A forwarding address", tr: "Yönlendirme adresi" }],
  },
  collections: { simple: [excel], later: [parasut, { en: "Google Sheets", tr: "Google E-Tablolar" }] },
  reports: { simple: [excel], later: [parasut, { en: "Google Sheets", tr: "Google E-Tablolar" }] },
  knowledge: { simple: [upload], later: [{ en: "Google Drive, OneDrive", tr: "Google Drive, OneDrive" }] },
  products: { simple: [excel], later: [{ en: "ikas, Shopify, Trendyol", tr: "ikas, Shopify, Trendyol" }] },
  quotes: { simple: [upload], later: [parasut] },
  grants: { simple: [upload], later: [] },
  website: { simple: [brief, { en: "A page to download (index.html)", tr: "İndirilecek sayfa (index.html)" }], later: [{ en: "Publishing on your domain", tr: "Alan adınızda yayın" }] },
  emails: { simple: [brief, { en: "Copy into your e-mail service", tr: "E-posta servisinize kopyalama" }], later: [{ en: "Mailchimp, Klaviyo, Brevo", tr: "Mailchimp, Klaviyo, Brevo" }] },
  content: { simple: [brief], later: [{ en: "Scheduling to Instagram and TikTok", tr: "Instagram ve TikTok'a zamanlama" }] },
  creatives: { simple: [brief], later: [{ en: "Meta and Google ad accounts", tr: "Meta ve Google reklam hesapları" }] },
  // Read in the customer's browser; only sums per product and month are sent (doc "The order suggestion bot").
  orders: {
    simple: [{ en: "Excel or CSV exports, read in your browser", tr: "Excel ya da CSV dışa aktarımları, tarayıcınızda okunur" }],
    later: [{ en: "Logo, Mikro, Netsis", tr: "Logo, Mikro, Netsis" }],
  },
};

export const connectionsCopy = {
  simple: { en: "At the start", tr: "Başlangıçta" },
  later: { en: "Later, one click", tr: "Sonra, tek tıkla" },
  waiting: { en: "Opens with the bot engine", tr: "Bot motoruyla açılacak" },
} as const;
