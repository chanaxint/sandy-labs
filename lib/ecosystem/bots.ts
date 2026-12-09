/**
 * The ready-made business bots that SandyFlow sets up for a brand (shown on /flow by
 * components/ecosystem/BusinessBots.tsx). Each one is described by what goes in and what
 * comes out, in the customer's words. The bots run on Sandy Labs' own bot server, not in
 * this site; nothing here talks to them.
 */
import type { Localized } from "@/lib/i18n/types";

export type BusinessBot = {
  id: string;
  name: Localized;
  /** What the customer hands over. */
  input: Localized;
  /** What they get back. */
  output: Localized;
};

export const businessBotsCopy = {
  eyebrow: { en: "Business bots", tr: "İş botları" },
  title: { en: "Ready-made bots for the routine office work.", tr: "Ofisteki rutin işler için hazır botlar." },
  lede: {
    en: "Each one is set up with your own files and rules, and tried on your real documents before you start using it.",
    tr: "Her biri senin dosyaların ve kurallarınla kurulur, kullanmaya başlamadan önce gerçek belgelerinle denenir.",
  },
  inputLabel: { en: "You give", tr: "Sen verirsin" },
  outputLabel: { en: "You get", tr: "Sen alırsın" },
} as const;

export const businessBots: BusinessBot[] = [
  {
    id: "invoices",
    name: { en: "Invoice reader", tr: "Fatura okuyucu" },
    input: { en: "Invoices as PDF, phone photos or e-invoice XML", tr: "PDF, telefon fotoğrafı ya da e-fatura XML olarak faturalar" },
    output: { en: "An Excel sheet ready for your accounting software, doubtful lines flagged", tr: "Muhasebe programına aktarılmaya hazır Excel; şüpheli satırlar işaretli" },
  },
  {
    id: "collections",
    name: { en: "Collections tracker", tr: "Tahsilat takibi" },
    input: { en: "Your list of customer balances", tr: "Cari bakiye listen" },
    output: { en: "Who owes what and for how long, with a polite reminder ready for each", tr: "Kimin ne kadar ve ne zamandır borçlu olduğu; her biri için hazır, kibar bir hatırlatma" },
  },
  {
    id: "quotes",
    name: { en: "Quote builder", tr: "Teklif hazırlayıcı" },
    input: { en: "A customer's request, as they wrote it", tr: "Müşterinin talebi, yazdığı haliyle" },
    output: { en: "A priced, numbered quote on your letterhead, as a Word file", tr: "Antetli kâğıdında, fiyatlı ve numaralı bir Word teklifi" },
  },
  {
    id: "reports",
    name: { en: "Weekly report", tr: "Haftalık rapor" },
    input: { en: "Your sales and expense files", tr: "Satış ve gider dosyaların" },
    output: { en: "A report with charts and a short commentary, by e-mail every Monday", tr: "Grafikli ve kısa yorumlu bir rapor; her pazartesi e-postanda" },
  },
  {
    id: "assistant",
    name: { en: "Customer assistant", tr: "Müşteri asistanı" },
    input: { en: "Your customers' messages on your website or WhatsApp", tr: "Müşterilerinin web sitende ya da WhatsApp'ta yazdıkları" },
    output: { en: "Answers from your prices, hours and FAQ; complaints handed to your team", tr: "Fiyatların, çalışma saatlerin ve SSS'inden cevaplar; şikâyetler ekibine devredilir" },
  },
  {
    id: "knowledge",
    name: { en: "Knowledge assistant", tr: "Bilgi asistanı" },
    input: { en: "Your procedures, price lists and regulations", tr: "Prosedürlerin, fiyat listelerin ve yönetmeliklerin" },
    output: { en: "Answers for your team, each with the document it comes from", tr: "Ekibine cevaplar; her biri geldiği belgeyle birlikte" },
  },
  {
    id: "products",
    name: { en: "Product copy", tr: "Ürün metinleri" },
    input: { en: "Product details and your notes", tr: "Ürün bilgileri ve notların" },
    output: { en: "Titles and descriptions for your store and each marketplace", tr: "Mağazan ve her pazaryeri için başlık ve açıklamalar" },
  },
  {
    id: "grants",
    name: { en: "Grant applications", tr: "Destek başvurusu" },
    input: { en: "A support programme's guide and the company's details", tr: "Bir destek programının rehberi ve firma bilgileri" },
    output: { en: "The conditions as a checklist with page references, and a draft application", tr: "Sayfa numaralı şart listesi ve taslak başvuru" },
  },
];
