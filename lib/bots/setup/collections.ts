/**
 * The collections tracker's setup. Its answers become the engine's `tahsilat.yaml` shape: the
 * company that signs the reminders, where payments go, the usual payment term, and the tone of
 * each of the three reminders. Key names follow the draft in docs/business-bots-platform.md.
 */
import { list, num, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup, Option } from "@/lib/bots/setup/types";

const tones = (step: "first" | "second" | "final"): Option[] => {
  const s = {
    first: {
      gentle: { en: "Hello, a quick reminder: invoice 0142 (4,800 TL) was due on 12 May. Have a good day!", tr: "Merhaba, küçük bir hatırlatma: 12 Mayıs vadeli 0142 no'lu faturanız (4.800 TL) henüz ödenmemiş görünüyor. İyi günler!" },
      plain: { en: "Invoice 0142, 4,800 TL, was due on 12 May. IBAN below.", tr: "0142 no'lu, 4.800 TL tutarlı faturanızın vadesi 12 Mayıs'ta doldu. IBAN aşağıda." },
    },
    second: {
      gentle: { en: "Hello again, invoice 0142 is still open. Could you let us know when to expect it?", tr: "Tekrar merhaba, 0142 no'lu faturanız hâlâ açık görünüyor. Ne zaman ödeyebileceğinizi bize bildirebilir misiniz?" },
      plain: { en: "Invoice 0142 is now 15 days overdue. Please pay this week.", tr: "0142 no'lu faturanızın vadesi 15 gün geçti. Lütfen bu hafta içinde ödeyiniz." },
    },
    final: {
      gentle: { en: "Invoice 0142 is 30 days overdue. Please call us so we can find a way together.", tr: "0142 no'lu faturanızın vadesi 30 gün geçti. Birlikte bir yol bulmak için lütfen bizi arayın." },
      plain: { en: "Invoice 0142 is 30 days overdue. Without payment within 7 days we will take formal steps.", tr: "0142 no'lu faturanızın vadesi 30 gün geçti. 7 gün içinde ödenmezse yasal süreç başlatılacaktır." },
    },
  }[step];
  return [
    { id: "gentle", label: { en: "Gentle", tr: "Nazik" }, sample: s.gentle },
    { id: "plain", label: { en: "Plain and firm", tr: "Net ve kararlı" }, sample: s.plain },
  ];
};

export const collectionsSetup: BotSetup = {
  bot: "collections",
  name: { en: "Collections tracker", tr: "Tahsilat takibi" },
  intro: {
    title: { en: "Let's get you paid on time, politely.", tr: "Alacaklarınızı kibarca, zamanında toplayalım." },
    body: {
      en: "From your list of balances it shows who owes what and for how long, and writes each customer a reminder in your voice, ready for you to send.",
      tr: "Cari bakiye listenizden kimin ne kadar ve ne zamandır borçlu olduğunu çıkarır; her müşteriye sizin ağzınızdan, göndermeye hazır bir hatırlatma yazar.",
    },
    minutes: 3,
  },
  review: { en: "Here's how your reminders will go.", tr: "Hatırlatmalarınız böyle gidecek." },
  questions: [
    ...sharedQuestions,
    {
      id: "title",
      kind: "text",
      title: { en: "Which company title signs the reminders?", tr: "Hatırlatmalar hangi unvanla gitsin?" },
      placeholder: { en: "e.g. Demir Yapı Malzemeleri Ltd. Şti.", tr: "ör. Demir Yapı Malzemeleri Ltd. Şti." },
    },
    {
      id: "iban",
      check: "iban",
      kind: "text",
      title: { en: "Which IBAN should customers pay into?", tr: "Müşteriler hangi IBAN'a ödesin?" },
      placeholder: { en: "TR00 0000 0000 0000 0000 0000 00", tr: "TR00 0000 0000 0000 0000 0000 00" },
    },
    {
      id: "bank",
      kind: "text",
      title: { en: "Which bank is it at?", tr: "Hangi bankada?" },
      placeholder: { en: "e.g. Ziraat Bankası, Kadıköy", tr: "ör. Ziraat Bankası, Kadıköy" },
      optional: true,
    },
    {
      id: "term",
      kind: "number",
      title: { en: "What's your usual payment term?", tr: "Genelde kaç gün vade veriyorsunuz?" },
      help: { en: "Used when an invoice has no due date of its own.", tr: "Faturada vade yazmıyorsa bu kullanılır." },
      unit: { en: "days", tr: "gün" },
      min: 0,
      max: 180,
      step: 15,
      initial: 30,
    },
    {
      id: "signer",
      kind: "text",
      title: { en: "Who signs the reminders?", tr: "Hatırlatmaları kim imzalasın?" },
      placeholder: { en: "e.g. Ayşe Demir, Accounts", tr: "ör. Ayşe Demir, Muhasebe" },
    },
    { id: "toneFirst", kind: "choice", title: { en: "The first reminder should sound…", tr: "İlk hatırlatma nasıl olsun?" }, options: tones("first") },
    { id: "toneSecond", kind: "choice", title: { en: "If it's still unpaid two weeks later…", tr: "İki hafta sonra hâlâ ödenmemişse…" }, options: tones("second") },
    { id: "toneFinal", kind: "choice", title: { en: "And the last reminder, after a month…", tr: "Bir ay sonraki son hatırlatma…" }, options: tones("final") },
    {
      id: "source",
      kind: "multi",
      title: { en: "Where does your list of balances come from?", tr: "Cari bakiye listeniz nereden gelecek?" },
      defaults: ["excel"],
      options: [
        { id: "excel", label: { en: "An Excel I upload", tr: "Yüklediğim bir Excel" }, hint: { en: "Exported from your accounting software.", tr: "Muhasebe programınızdan alınmış." } },
        { id: "parasut", label: { en: "Paraşüt", tr: "Paraşüt" }, soon: true },
        { id: "sheets", label: { en: "Google Sheets", tr: "Google Sheets" }, soon: true },
      ],
    },
  ],
  toSettings(a) {
    return {
      firma: { unvan: str(a, "title") || str(a, "name"), telefon: str(a, "phone"), iban: str(a, "iban").replace(/\s+/g, " "), banka: str(a, "bank"), imza: str(a, "signer") },
      varsayilan_vade_gun: num(a, "term", 30),
      hatirlatma_tonu: { ilk: str(a, "toneFirst") || "gentle", ikinci: str(a, "toneSecond") || "gentle", son: str(a, "toneFinal") || "plain" },
      kaynak: list(a, "source"),
    };
  },
};
