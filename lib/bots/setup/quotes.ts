/**
 * The quote builder's setup. Its answers become the engine's `teklif.yaml` shape: the
 * letterhead's company details, numbering, validity, currency, standard terms and the price
 * list it prices from (it never prices an item that isn't on it). Key names follow the draft
 * in docs/business-bots-platform.md. The logo is uploaded once the workspace opens.
 */
import { list, num, rows, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const termText: Record<string, string> = {
  delivery: "Teslim süresi sipariş onayından itibaren belirtilen iş günüdür.",
  advance: "Siparişte %50 peşin, kalanı teslimde ödenir.",
  vat: "Fiyatlara KDV dahil değildir.",
  warranty: "Ürünler 2 yıl garantilidir.",
  install: "Montaj ve nakliye fiyata dahildir.",
};

export const quotesSetup: BotSetup = {
  bot: "quotes",
  name: { en: "Quote builder", tr: "Teklif hazırlayıcı" },
  intro: {
    title: { en: "Let's have your quotes ready when customers ask.", tr: "Müşteri sorduğunda teklifiniz hazır olsun." },
    body: {
      en: "From a customer's request as they wrote it, it prices from your own list and writes a numbered quote on your letterhead. Anything not on your list is left for you to price.",
      tr: "Müşterinin yazdığı talepten, sizin fiyat listenizle numaralı ve antetli bir teklif hazırlar. Listenizde olmayan kalemi fiyatlamaz, size bırakır.",
    },
    minutes: 4,
  },
  review: { en: "Here's what goes on your quotes.", tr: "Teklifleriniz bunlarla hazırlanacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "title",
      kind: "text",
      title: { en: "Your company title for the letterhead?", tr: "Antette hangi unvan yazsın?" },
      placeholder: { en: "e.g. Demir Yapı Malzemeleri Ltd. Şti.", tr: "ör. Demir Yapı Malzemeleri Ltd. Şti." },
    },
    {
      id: "taxOffice",
      kind: "text",
      title: { en: "Tax office and number?", tr: "Vergi dairesi ve numarası?" },
      placeholder: { en: "e.g. Kadıköy VD · 1234567890", tr: "ör. Kadıköy VD · 1234567890" },
    },
    {
      id: "iban",
      check: "iban",
      kind: "text",
      title: { en: "IBAN for payments?", tr: "Ödeme için IBAN?" },
      placeholder: { en: "TR00 0000 0000 0000 0000 0000 00", tr: "TR00 0000 0000 0000 0000 0000 00" },
      optional: true,
    },
    {
      id: "signer",
      kind: "text",
      title: { en: "Who signs the quotes?", tr: "Teklifleri kim imzalasın?" },
      placeholder: { en: "e.g. Mert Demir, Sales", tr: "ör. Mert Demir, Satış" },
    },
    {
      id: "prefix",
      check: "prefix",
      kind: "text",
      title: { en: "How should quote numbers start?", tr: "Teklif numaraları nasıl başlasın?" },
      help: { en: "e.g. TKF → TKF-2026-0001", tr: "ör. TKF → TKF-2026-0001" },
      placeholder: { en: "TKF", tr: "TKF" },
      optional: true,
    },
    {
      id: "validity",
      kind: "number",
      title: { en: "How long is a quote valid?", tr: "Teklif kaç gün geçerli olsun?" },
      unit: { en: "days", tr: "gün" },
      min: 1,
      max: 90,
      step: 1,
      initial: 15,
    },
    {
      id: "currency",
      kind: "choice",
      title: { en: "Which currency do you quote in?", tr: "Hangi para biriminde teklif veriyorsunuz?" },
      options: [
        { id: "TRY", label: { en: "Turkish lira (TL)", tr: "Türk lirası (TL)" } },
        { id: "USD", label: { en: "US dollar", tr: "Dolar" } },
        { id: "EUR", label: { en: "Euro", tr: "Euro" } },
      ],
    },
    {
      id: "terms",
      kind: "multi",
      title: { en: "Which terms go at the bottom?", tr: "Teklifin altına hangi şartlar yazılsın?" },
      defaults: ["vat"],
      options: [
        { id: "delivery", label: { en: "Delivery time from order", tr: "Teslim süresi" }, hint: { en: termText.delivery, tr: termText.delivery } },
        { id: "advance", label: { en: "Half up front, half on delivery", tr: "Yarısı peşin, yarısı teslimde" } },
        { id: "vat", label: { en: "Prices exclude VAT", tr: "Fiyatlara KDV dahil değil" } },
        { id: "warranty", label: { en: "2-year warranty", tr: "2 yıl garanti" } },
        { id: "install", label: { en: "Installation and transport included", tr: "Montaj ve nakliye dahil" } },
      ],
    },
    {
      id: "prices",
      kind: "priceList",
      middle: { en: "Unit", tr: "Birim" },
      title: { en: "What do you sell, and at what price?", tr: "Neler satıyorsunuz, fiyatları ne?" },
      help: {
        en: "A few to start; a long list can be uploaded as Excel once your workspace opens.",
        tr: "Başlangıç için birkaç tane yeter; uzun listeyi çalışma alanınız açılınca Excel olarak yüklersiniz.",
      },
      optional: true,
    },
  ],
  toSettings(a) {
    return {
      firma: { unvan: str(a, "title") || str(a, "name"), adres: str(a, "address"), telefon: str(a, "phone"), web: str(a, "web"), vergi: str(a, "taxOffice"), iban: str(a, "iban"), imza: str(a, "signer") },
      numara_oneki: (str(a, "prefix") || "TKF").toUpperCase(),
      gecerlilik_gun: num(a, "validity", 15),
      para_birimi: str(a, "currency") || "TRY",
      sartlar: list(a, "terms").map((id) => termText[id]).filter(Boolean),
      fiyat_listesi: rows(a, "prices").map((r) => ({ kalem: r.name.trim(), birim: r.duration.trim(), fiyat: r.price.trim() })),
    };
  },
};
