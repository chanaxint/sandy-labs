/**
 * The product copy writer's setup. Its answers become the engine's `icerik.yaml` shape: the
 * brand, its tone, where it sells (each marketplace's length rules follow), words it never uses,
 * the closing line, and whether English is written too. Key names follow the draft in
 * docs/business-bots-platform.md.
 */
import { list, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const toneText = {
  warm: "Sıcak ve samimi; okuyana 'siz' diye seslen, ürünün hissini anlat.",
  expert: "Bilgili ve net; malzemeyi, ölçüyü, kullanımı öne çıkar.",
  premium: "Sade ve seçkin; az kelime, abartısız övgü.",
} as const;

export const productsSetup: BotSetup = {
  bot: "products",
  name: { en: "Product copy", tr: "Ürün metinleri" },
  intro: {
    title: { en: "Let's write every product's words for you.", tr: "Ürünlerinizin yazılarını sizin yerinize yazalım." },
    body: {
      en: "From your product details and notes it writes titles and descriptions for your store and each marketplace, within their rules, in your brand's voice.",
      tr: "Ürün bilgileriniz ve notlarınızdan, mağazanız ve her pazaryeri için kurallarına uygun başlık ve açıklamaları markanızın diliyle yazar.",
    },
    minutes: 2,
  },
  review: { en: "Here's how your products will be written.", tr: "Ürünleriniz böyle yazılacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "tone",
      kind: "choice",
      title: { en: "How should your products sound?", tr: "Ürünleriniz nasıl anlatılsın?" },
      options: [
        { id: "warm", label: { en: "Warm and friendly", tr: "Sıcak ve samimi" }, sample: { en: "Soft as your favourite sweater, made to be lived in.", tr: "En sevdiğiniz kazak kadar yumuşak; her gün giyilmek için." } },
        { id: "expert", label: { en: "Knowledgeable and exact", tr: "Bilgili ve net" }, sample: { en: "100% merino, 280 g/m², machine wash at 30°C.", tr: "%100 merinos, 280 g/m², 30°C'de makinede yıkanabilir." } },
        { id: "premium", label: { en: "Quiet and refined", tr: "Sade ve seçkin" }, sample: { en: "Merino. Cut close, made to last.", tr: "Merinos. Tam kalıp, uzun ömürlü." } },
      ],
    },
    {
      id: "channels",
      kind: "multi",
      title: { en: "Where do you sell?", tr: "Nerelerde satıyorsunuz?" },
      help: { en: "Each one's title and length rules are followed.", tr: "Her birinin başlık ve uzunluk kurallarına uyulur." },
      defaults: ["store"],
      options: [
        { id: "store", label: { en: "My own store", tr: "Kendi mağazam" } },
        { id: "trendyol", label: { en: "Trendyol", tr: "Trendyol" } },
        { id: "hepsiburada", label: { en: "Hepsiburada", tr: "Hepsiburada" } },
        { id: "n11", label: { en: "n11", tr: "n11" } },
        { id: "amazon", label: { en: "Amazon", tr: "Amazon" } },
      ],
    },
    {
      id: "avoid",
      kind: "list",
      title: { en: "Words you never use?", tr: "Hiç kullanmadığınız kelimeler?" },
      placeholder: { en: "e.g. cheap", tr: "ör. ucuz" },
      optional: true,
    },
    {
      id: "closing",
      kind: "text",
      title: { en: "A line to end every description?", tr: "Her açıklamanın sonuna bir cümle?" },
      placeholder: { en: "e.g. Ships the same day when ordered by 2 p.m.", tr: "ör. 14:00'e kadar verilen siparişler aynı gün kargoda." },
      optional: true,
    },
    {
      id: "english",
      kind: "choice",
      title: { en: "Write them in English too?", tr: "İngilizcelerini de yazsın mı?" },
      options: [
        { id: "no", label: { en: "Turkish only", tr: "Yalnızca Türkçe" } },
        { id: "yes", label: { en: "Turkish and English", tr: "Türkçe ve İngilizce" } },
      ],
    },
  ],
  toSettings(a) {
    const tone = (str(a, "tone") || "warm") as keyof typeof toneText;
    return {
      marka: str(a, "name"),
      ton: toneText[tone] ?? toneText.warm,
      kanallar: list(a, "channels"),
      yasak_kelimeler: list(a, "avoid"),
      kapanis: str(a, "closing"),
      diller: str(a, "english") === "yes" ? ["tr", "en"] : ["tr"],
    };
  },
};
