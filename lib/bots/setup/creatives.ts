/**
 * The creative matrix's setup. Its answers become the engine's settings (engine/bots/creatives.py):
 * what is advertised, where, to which audiences (up to four), from which angles, in which formats,
 * the offer if there is one, and what sets the business apart. Each run's note is the brief.
 */
import { list, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const goals = { sales: "Satış", leads: "Başvuru / mesaj", visits: "Mağaza ziyareti", awareness: "Bilinirlik" } as const;
const platforms = { meta: "Meta (Instagram/Facebook)", tiktok: "TikTok", google: "Google / YouTube" } as const;

export const creativesSetup: BotSetup = {
  bot: "creatives",
  name: { en: "Creative matrix", tr: "Kreatif matrisi" },
  intro: {
    title: { en: "Let's lay out your ads to test.", tr: "Test edilecek reklamlarınızı dizelim." },
    body: {
      en: "It builds a matrix of your audiences and angles and writes each ad: the hook, headline, text, visual, call to action and what it tests, each checked against the platforms' limits.",
      tr: "Kitleleriniz ve açılarınızdan bir matris kurar, her reklamı yazar: kanca, başlık, metin, görsel, çağrı ve neyi test ettiği; hepsi platform sınırlarına göre kontrol edilir.",
    },
    minutes: 3,
  },
  review: { en: "Here's the matrix it will build.", tr: "Kurulacak matris bu." },
  questions: [
    ...sharedQuestions,
    {
      id: "product",
      kind: "text",
      title: { en: "What are you advertising?", tr: "Neyin reklamını yapıyorsunuz?" },
      placeholder: { en: "e.g. Our handmade mug set", tr: "ör. El yapımı kupa setimiz" },
    },
    {
      id: "audiences",
      kind: "list",
      title: { en: "Who should see it?", tr: "Kimler görsün?" },
      help: { en: "Up to four audiences, one per line.", tr: "En fazla dört kitle, her satıra bir tane." },
      placeholder: { en: "e.g. People looking for a gift", tr: "ör. Hediye arayanlar" },
    },
    {
      id: "platforms",
      kind: "multi",
      title: { en: "Where do the ads run?", tr: "Reklamlar nerede çıkacak?" },
      defaults: ["meta"],
      options: [
        { id: "meta", label: { en: "Instagram & Facebook", tr: "Instagram ve Facebook" } },
        { id: "tiktok", label: { en: "TikTok", tr: "TikTok" } },
        { id: "google", label: { en: "Google & YouTube", tr: "Google ve YouTube" } },
      ],
    },
    {
      id: "goal",
      kind: "choice",
      title: { en: "What should the ads bring?", tr: "Reklamlar ne getirsin?" },
      options: [
        { id: "sales", label: { en: "Sales", tr: "Satış" } },
        { id: "leads", label: { en: "Messages and sign-ups", tr: "Mesaj ve başvuru" } },
        { id: "visits", label: { en: "Visits to the shop", tr: "Mağaza ziyareti" } },
        { id: "awareness", label: { en: "Being known", tr: "Bilinirlik" } },
      ],
    },
    {
      id: "angles",
      kind: "multi",
      title: { en: "Which angles to test?", tr: "Hangi açılar denensin?" },
      defaults: ["pain", "benefit", "proof", "objection"],
      options: [
        { id: "pain", label: { en: "The problem it solves", tr: "Çözdüğü dert" } },
        { id: "benefit", label: { en: "The benefit", tr: "Sağladığı fayda" } },
        { id: "proof", label: { en: "Customers' words", tr: "Müşteri deneyimi" } },
        { id: "offer", label: { en: "The offer", tr: "Teklif" } },
        { id: "objection", label: { en: "Answering a doubt", tr: "Tereddüdü yanıtlamak" } },
        { id: "before_after", label: { en: "Before and after", tr: "Önce ve sonra" } },
        { id: "story", label: { en: "Behind the scenes", tr: "Perde arkası" } },
      ],
    },
    {
      id: "offer",
      kind: "text",
      title: { en: "What's the offer?", tr: "Teklif ne?" },
      placeholder: { en: "e.g. Free shipping this week", tr: "ör. Bu hafta kargo bedava" },
      showIf: (a) => Array.isArray(a.angles) && (a.angles as string[]).includes("offer"),
    },
    {
      id: "formats",
      kind: "multi",
      title: { en: "Which formats can you make?", tr: "Hangi formatları hazırlayabilirsiniz?" },
      defaults: ["image", "video", "carousel"],
      options: [
        { id: "image", label: { en: "Single image", tr: "Tek görsel" } },
        { id: "carousel", label: { en: "Carousel", tr: "Kaydırmalı" } },
        { id: "video", label: { en: "Short video", tr: "Kısa video" } },
        { id: "story", label: { en: "Story", tr: "Story" } },
      ],
    },
    {
      id: "edge",
      kind: "text",
      title: { en: "What sets you apart?", tr: "Sizi farklı kılan ne?" },
      placeholder: { en: "e.g. Every piece is made by hand in our workshop", tr: "ör. Her parça atölyemizde elde yapılıyor" },
    },
  ],
  toSettings(a) {
    const goal = (str(a, "goal") || "sales") as keyof typeof goals;
    const angles = list(a, "angles");
    return {
      marka: str(a, "name"),
      urun: str(a, "product"),
      kitleler: list(a, "audiences").slice(0, 4),
      platformlar: list(a, "platforms").map((p) => platforms[p as keyof typeof platforms]).filter(Boolean),
      hedef: goals[goal] ?? goals.sales,
      acilar: angles,
      teklif: angles.includes("offer") ? str(a, "offer") : "",
      formatlar: list(a, "formats"),
      fark: str(a, "edge"),
    };
  },
};
