/**
 * The invoice reader's setup. Its answers become the engine's `ayarlar.yaml` shape: the company
 * the invoices are checked against, the accounting software whose import columns the Excel
 * follows, the VAT rates it expects, and how invoices reach it. Key names follow the draft in
 * docs/business-bots-platform.md; they are checked against the engine when it is connected.
 */
import { list, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const software = { parasut: "Paraşüt", logo: "Logo", mikro: "Mikro", luca: "Luca", excel: "Excel" } as const;

export const invoicesSetup: BotSetup = {
  bot: "invoices",
  name: { en: "Invoice reader", tr: "Fatura okuyucu" },
  intro: {
    title: { en: "Let's get your invoices read for you.", tr: "Faturalarınızı sizin yerinize okutalım." },
    body: {
      en: "It reads PDFs, photos and e-invoices, checks the totals and VAT, and hands you an Excel ready for your accounting software. A doubtful line is flagged, never guessed.",
      tr: "PDF, fotoğraf ve e-faturaları okur, toplamları ve KDV'yi kontrol eder, muhasebe programınıza hazır bir Excel verir. Şüpheli satırı işaretler, tahmin etmez.",
    },
    minutes: 2,
  },
  review: { en: "Here's how your invoices will be read.", tr: "Faturalarınız böyle okunacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "title",
      kind: "text",
      title: { en: "Your company's full title?", tr: "Şirketinizin tam unvanı?" },
      help: { en: "As it appears on invoices: it tells your purchases from your sales.", tr: "Faturalarda yazdığı gibi: alış ve satış faturalarınızı bununla ayırır." },
      placeholder: { en: "e.g. Lavanta Güzellik Hizmetleri Ltd. Şti.", tr: "ör. Lavanta Güzellik Hizmetleri Ltd. Şti." },
    },
    {
      id: "taxNo",
      check: "taxNo",
      kind: "text",
      input: "tel",
      title: { en: "Your tax number?", tr: "Vergi numaranız?" },
      help: { en: "10 digits (or 11 for a sole trader's ID number).", tr: "10 hane (şahıs şirketiyseniz 11 haneli T.C. kimlik no)." },
      placeholder: { en: "1234567890", tr: "1234567890" },
    },
    {
      id: "software",
      kind: "choice",
      title: { en: "Which accounting software do you use?", tr: "Hangi muhasebe programını kullanıyorsunuz?" },
      help: { en: "The Excel's columns follow its import format.", tr: "Excel'in sütunları onun içe aktarma biçimine göre hazırlanır." },
      options: [
        { id: "parasut", label: { en: "Paraşüt", tr: "Paraşüt" } },
        { id: "logo", label: { en: "Logo", tr: "Logo" } },
        { id: "mikro", label: { en: "Mikro", tr: "Mikro" } },
        { id: "luca", label: { en: "Luca", tr: "Luca" } },
        { id: "excel", label: { en: "None, a plain Excel is fine", tr: "Yok, düz Excel yeter" } },
      ],
      other: true,
    },
    {
      id: "vat",
      kind: "multi",
      title: { en: "Which VAT rates appear on your invoices?", tr: "Faturalarınızda hangi KDV oranları geçiyor?" },
      help: { en: "Any other rate is flagged for you to check.", tr: "Başka bir oran görürse kontrol etmeniz için işaretler." },
      defaults: ["20", "10"],
      options: [
        { id: "20", label: { en: "20%", tr: "%20" } },
        { id: "10", label: { en: "10%", tr: "%10" } },
        { id: "1", label: { en: "1%", tr: "%1" } },
        { id: "0", label: { en: "0% (exempt)", tr: "%0 (istisna)" } },
      ],
    },
    {
      id: "intake",
      kind: "multi",
      title: { en: "How will your invoices reach it?", tr: "Faturalar ona nasıl ulaşacak?" },
      defaults: ["upload"],
      options: [
        { id: "upload", label: { en: "I upload them", tr: "Ben yüklerim" }, hint: { en: "PDF, photo or e-invoice XML, many at once.", tr: "PDF, fotoğraf ya da e-fatura XML; birçoğu birden." } },
        { id: "email", label: { en: "Forwarded by e-mail", tr: "E-postayla iletirim" }, soon: true },
        { id: "parasut", label: { en: "Straight from Paraşüt", tr: "Doğrudan Paraşüt'ten" }, soon: true },
      ],
    },
  ],
  toSettings(a) {
    const sw = str(a, "software");
    return {
      firma: { unvan: str(a, "title") || str(a, "name"), vkn: str(a, "taxNo").replace(/\s/g, ""), telefon: str(a, "phone") },
      muhasebe_programi: software[sw as keyof typeof software] ?? sw,
      kdv_oranlari: list(a, "vat").map(Number),
      giris_yollari: list(a, "intake"),
    };
  },
};
