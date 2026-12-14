/**
 * The website maker's setup. Its answers become the engine's settings (engine/bots/website.py):
 * the brand, what it offers and to whom, its tone and colours, what a visitor should do (the
 * page's button), and the contact details the page shows. The brief it is given each time
 * (a note or a document) adds what's new.
 */
import { list, sectorTr, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const goals = {
  whatsapp: "WhatsApp'tan yazmak",
  call: "Aramak",
  visit: "Ziyaret etmek",
  buy: "Satın almak",
  email: "E-posta göndermek",
} as const;

const tones = {
  warm: "Sıcak ve samimi",
  expert: "Bilgili ve güven veren",
  bold: "Enerjik ve iddialı",
  calm: "Sade ve sakin",
} as const;

export const websiteSetup: BotSetup = {
  bot: "website",
  name: { en: "Website maker", tr: "Web sitesi botu" },
  intro: {
    title: { en: "Let's make your website's first page.", tr: "Web sitenizin ilk sayfasını yapalım." },
    body: {
      en: "From your answers and a short note it writes and builds a one-page website: your words, your colours, your contact buttons, ready to download.",
      tr: "Cevaplarınızdan ve kısa bir nottan tek sayfalık bir site yazar ve kurar: sizin sözleriniz, renkleriniz, iletişim düğmeleriniz; indirmeye hazır.",
    },
    minutes: 3,
  },
  review: { en: "Here's what your page will say.", tr: "Sayfanız bunları anlatacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "offers",
      kind: "list",
      title: { en: "What do you offer?", tr: "Neler sunuyorsunuz?" },
      help: { en: "One per line: a product, a service, a menu.", tr: "Her satıra bir tane: ürün, hizmet, menü." },
      placeholder: { en: "e.g. Handmade mugs", tr: "ör. El yapımı kupalar" },
    },
    {
      id: "audience",
      kind: "text",
      title: { en: "Who is it for?", tr: "Kimler için?" },
      placeholder: { en: "e.g. people who love a well-laid table", tr: "ör. sofrasına özen gösterenler" },
    },
    {
      id: "goal",
      kind: "choice",
      title: { en: "What should a visitor do?", tr: "Ziyaretçi ne yapsın?" },
      help: { en: "The page's main button.", tr: "Sayfanın ana düğmesi." },
      options: [
        { id: "whatsapp", label: { en: "Message on WhatsApp", tr: "WhatsApp'tan yazsın" } },
        { id: "call", label: { en: "Call", tr: "Arasın" } },
        { id: "visit", label: { en: "Come to the shop", tr: "Dükkâna gelsin" } },
        { id: "buy", label: { en: "Buy online", tr: "İnternetten alsın" } },
        { id: "email", label: { en: "Send an e-mail", tr: "E-posta göndersin" } },
      ],
    },
    {
      id: "whatsapp",
      kind: "choice",
      title: { en: "Is your WhatsApp the same number?", tr: "WhatsApp numaranız aynı mı?" },
      options: [
        { id: "same", label: { en: "Yes, the same", tr: "Evet, aynı" } },
        { id: "other", label: { en: "No, another one", tr: "Hayır, başka" } },
        { id: "none", label: { en: "I don't use WhatsApp", tr: "WhatsApp kullanmıyorum" } },
      ],
    },
    {
      id: "whatsappNumber",
      kind: "text",
      input: "tel",
      check: "phone",
      title: { en: "Your WhatsApp number?", tr: "WhatsApp numaranız?" },
      placeholder: { en: "0532 000 00 00", tr: "0532 000 00 00" },
      showIf: (a) => a.whatsapp === "other",
    },
    {
      id: "email",
      kind: "text",
      input: "email",
      check: "email",
      title: { en: "An e-mail to show on the page?", tr: "Sayfada görünecek bir e-posta?" },
      placeholder: { en: "hello@yourbusiness.com", tr: "merhaba@isletmeniz.com" },
      optional: true,
      skip: { en: "No e-mail on the page", tr: "Sayfada e-posta olmasın" },
    },
    {
      id: "instagram",
      kind: "text",
      title: { en: "Your Instagram?", tr: "Instagram hesabınız?" },
      placeholder: { en: "@yourbusiness", tr: "@isletmeniz" },
      optional: true,
      skip: { en: "I don't have one", tr: "Hesabım yok" },
    },
    {
      id: "tone",
      kind: "choice",
      title: { en: "How should it sound?", tr: "Nasıl bir dille yazılsın?" },
      options: [
        { id: "warm", label: { en: "Warm and friendly", tr: "Sıcak ve samimi" } },
        { id: "expert", label: { en: "Knowledgeable and trusted", tr: "Bilgili ve güven veren" } },
        { id: "bold", label: { en: "Lively and bold", tr: "Enerjik ve iddialı" } },
        { id: "calm", label: { en: "Quiet and simple", tr: "Sade ve sakin" } },
      ],
    },
    {
      id: "colour",
      kind: "choice",
      title: { en: "Which colours suit you?", tr: "Hangi renkler size yakışır?" },
      options: [
        { id: "sand", label: { en: "Sand and terracotta", tr: "Kum ve kiremit" } },
        { id: "ocean", label: { en: "Sea blue", tr: "Deniz mavisi" } },
        { id: "forest", label: { en: "Forest green", tr: "Orman yeşili" } },
        { id: "night", label: { en: "Night (dark)", tr: "Gece (koyu)" } },
        { id: "rose", label: { en: "Rose", tr: "Gül kurusu" } },
        { id: "mono", label: { en: "Black and white", tr: "Siyah beyaz" } },
      ],
    },
  ],
  toSettings(a) {
    const goal = (str(a, "goal") || "whatsapp") as keyof typeof goals;
    const tone = (str(a, "tone") || "warm") as keyof typeof tones;
    const wa = str(a, "whatsapp");
    return {
      marka: str(a, "name"),
      sektor: sectorTr(a),
      hedef_kitle: str(a, "audience"),
      hizmetler: list(a, "offers"),
      ton: tones[tone] ?? tones.warm,
      hedef: goals[goal] ?? goals.whatsapp,
      hedef_kod: goal in goals ? goal : "whatsapp",
      renk: str(a, "colour") || "sand",
      telefon: str(a, "phone"),
      whatsapp: wa === "other" ? str(a, "whatsappNumber") : "",
      whatsapp_ayni: wa === "same",
      eposta: str(a, "email"),
      adres: str(a, "address"),
      web: str(a, "web"),
      instagram: str(a, "instagram").replace(/^@/, ""),
    };
  },
};
