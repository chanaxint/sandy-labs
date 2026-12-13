/**
 * The customer assistant's setup (website chat today, WhatsApp later). Its answers become the
 * engine's `isletme.yaml` shape: business details, hours, tone, services with prices, FAQ,
 * campaigns, when to hand over to a person, and the messages it opens and closes with.
 */
import { faqBySector, generalFaq, sectorOptions, sharedQuestions } from "@/lib/bots/setup/shared";
import { days, type Answers, type BotSetup, type FaqRow, type Hours, type PriceRow } from "@/lib/bots/setup/types";

const toneText = {
  warm: "Sıcak, samimi ama profesyonel. 'Siz' diye hitap et. Kısa cümleler kur, en fazla 1-2 emoji kullan.",
  formal: "Resmi ve özenli. 'Siz' diye hitap et, emoji kullanma, eksiksiz ve kibar cümleler kur.",
  short: "Kısa ve net. 'Siz' diye hitap et, gereksiz nezaket cümlesi kurma, emoji kullanma.",
} as const;

const handoverText: Record<string, string> = {
  person: "Müşteri gerçek bir kişiyle görüşmek istiyorsa",
  complaint: "Şikayet, memnuniyetsizlik veya iade talebi varsa",
  health: "Sağlık sorunu, alerji, hamilelik gibi tıbbi bir konu soruluyorsa",
  discount: "İndirim pazarlığı yapılıyorsa",
  unknown: "Cevabı bilgilerde yoksa ve müşteri ısrar ediyorsa",
};

const dayNameTr = { mon: "Pazartesi", tue: "Salı", wed: "Çarşamba", thu: "Perşembe", fri: "Cuma", sat: "Cumartesi", sun: "Pazar" } as const;

const str = (a: Answers, k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "");
const list = (a: Answers, k: string) => (Array.isArray(a[k]) ? (a[k] as string[]) : []);

export const assistantSetup: BotSetup = {
  bot: "assistant",
  name: { en: "Customer assistant", tr: "Müşteri asistanı" },
  intro: {
    title: { en: "Let's teach your assistant about your business.", tr: "Asistanınıza işletmenizi tanıtalım." },
    body: {
      en: "It answers your customers from what you tell it here: hours, prices, common questions. It never makes up a price, and it hands a conversation to your team when it should.",
      tr: "Müşterilerinize burada anlattıklarınızla cevap verir: saatler, fiyatlar, sık sorulan sorular. Fiyat uydurmaz, gerektiğinde konuşmayı ekibinize devreder.",
    },
    minutes: 5,
  },
  review: { en: "Here's what your assistant knows.", tr: "Asistanınız bunları biliyor." },
  questions: [
    ...sharedQuestions,
    {
      id: "tone",
      kind: "choice",
      title: { en: "How should it talk to your customers?", tr: "Müşterilerinizle nasıl konuşsun?" },
      options: [
        {
          id: "warm",
          label: { en: "Warm and friendly", tr: "Sıcak ve samimi" },
          sample: { en: "Hi! Lovely to hear from you 🌸 Facials start at 1,200 TL.", tr: "Merhaba, yazdığınıza çok sevindik 🌸 Cilt bakımımız 1.200 TL." },
        },
        {
          id: "formal",
          label: { en: "Polished and formal", tr: "Özenli ve resmi" },
          sample: { en: "Good afternoon. Our classic facial is priced at 1,200 TL.", tr: "İyi günler. Klasik cilt bakımı hizmetimizin ücreti 1.200 TL'dir." },
        },
        {
          id: "short",
          label: { en: "Short and direct", tr: "Kısa ve net" },
          sample: { en: "Facial: 1,200 TL, 60 minutes.", tr: "Cilt bakımı: 1.200 TL, 60 dk." },
        },
      ],
    },
    {
      id: "hours",
      kind: "hours",
      title: { en: "When are you open?", tr: "Hangi saatlerde açıksınız?" },
    },
    {
      id: "services",
      kind: "priceList",
      title: { en: "What do you offer, and for how much?", tr: "Neler sunuyorsunuz, fiyatları ne?" },
      help: {
        en: "It only quotes the prices you write here. Leave a price empty and it will say you'll confirm it.",
        tr: "Yalnızca burada yazdığınız fiyatları söyler. Fiyatı boş bırakırsanız, ekibin bildireceğini söyler.",
      },
    },
    {
      id: "appointments",
      kind: "choice",
      title: { en: "Do customers book appointments?", tr: "Müşterileriniz randevu alıyor mu?" },
      options: [
        { id: "yes", label: { en: "Yes", tr: "Evet" }, hint: { en: "It collects the request; your team confirms it.", tr: "Talebi toplar, ekibiniz onaylar." } },
        { id: "no", label: { en: "No", tr: "Hayır" } },
      ],
    },
    {
      id: "faq",
      kind: "faq",
      title: { en: "What do customers ask you most?", tr: "Müşterileriniz en çok ne soruyor?" },
      help: { en: "Tap a question to add it, then write your answer.", tr: "Eklemek için bir soruya dokunun, sonra cevabınızı yazın." },
      optional: true,
      suggest: (a: Answers) => [...(faqBySector[str(a, "sector")] ?? []), ...generalFaq],
    },
    {
      id: "campaigns",
      kind: "list",
      title: { en: "Anything on offer right now?", tr: "Şu an bir kampanyanız var mı?" },
      placeholder: { en: "e.g. Facial + brows together 2,700 TL in December", tr: "ör. Aralıkta cilt bakımı + kaş birlikte 2.700 TL" },
      optional: true,
    },
    {
      id: "handover",
      kind: "multi",
      title: { en: "When should a person from your team take over?", tr: "Hangi durumda ekibinizden biri devralsın?" },
      help: { en: "From then on the assistant stays quiet in that conversation.", tr: "O konuşmada asistan bundan sonra cevap vermez." },
      defaults: ["person", "complaint", "health"],
      options: [
        { id: "person", label: { en: "They ask for a person", tr: "Bir kişiyle görüşmek isterse" } },
        { id: "complaint", label: { en: "A complaint or a refund", tr: "Şikâyet veya iade" } },
        { id: "health", label: { en: "A health question", tr: "Sağlıkla ilgili bir soru" } },
        { id: "discount", label: { en: "Bargaining over price", tr: "Fiyat pazarlığı" } },
        { id: "unknown", label: { en: "It doesn't know and they insist", tr: "Cevabı bilmiyor ve müşteri ısrar ediyor" } },
      ],
    },
    {
      id: "privacy",
      check: "url",
      kind: "text",
      input: "url",
      title: { en: "Where is your privacy notice?", tr: "Aydınlatma metniniz nerede?" },
      help: {
        en: "Shown to customers when a chat starts. Your lawyer or accountant can give you one.",
        tr: "Sohbet başlarken müşteriye gösterilir. Avukatınız veya mali müşaviriniz hazırlayabilir.",
      },
      placeholder: { en: "yourbusiness.com/privacy", tr: "isletmeniz.com/kvkk" },
      optional: true,
    },
    {
      id: "channels",
      kind: "multi",
      title: { en: "Where will customers write to it?", tr: "Müşteriler ona nereden yazacak?" },
      defaults: ["website"],
      options: [
        { id: "website", label: { en: "On my website", tr: "Web sitemde" }, hint: { en: "One line of code, we show you where.", tr: "Tek satır kod, nereye ekleneceğini gösteriyoruz." } },
        { id: "link", label: { en: "A link or QR code", tr: "Bir bağlantı veya QR kod" }, hint: { en: "For Instagram, Google or your shop window.", tr: "Instagram, Google veya vitrin için." } },
        { id: "whatsapp", label: { en: "WhatsApp", tr: "WhatsApp" }, soon: true },
      ],
    },
  ],
  toSettings(a) {
    const name = str(a, "name");
    const phone = str(a, "phone");
    const sector = str(a, "sector");
    const sectorLabel = sectorOptions.find((o) => o.id === sector)?.label.tr ?? sector;
    const hours = a.hours as Hours | undefined;
    const tone = (str(a, "tone") || "warm") as keyof typeof toneText;
    const privacy = str(a, "privacy");
    return {
      isletme: { ad: name, sektor: sectorLabel, adres: str(a, "address"), telefon: phone, web: str(a, "web") },
      calisma_saatleri: Object.fromEntries(
        days.map((d) => [dayNameTr[d], hours?.[d]?.open ? `${hours[d].from}-${hours[d].to}` : "Kapalı"]),
      ),
      ton: toneText[tone] ?? toneText.warm,
      hizmetler: ((a.services as PriceRow[]) ?? [])
        .filter((r) => r.name.trim())
        .map((r) => ({ ad: r.name.trim(), sure: r.duration.trim(), fiyat: r.price.trim() || "Ekibimiz bilgi verecek" })),
      sss: ((a.faq as FaqRow[]) ?? []).filter((r) => r.q.trim() && r.a.trim()).map((r) => ({ soru: r.q.trim(), cevap: r.a.trim() })),
      kampanyalar: list(a, "campaigns").filter((s) => s.trim()),
      talep_turleri: [...(str(a, "appointments") === "yes" ? ["Randevu"] : []), "Fiyat teklifi", "Geri arama", "Şikayet", "Diğer"],
      personele_devir_durumlari: list(a, "handover").map((id) => handoverText[id]).filter(Boolean),
      kanallar: list(a, "channels"),
      mesajlar: {
        karsilama: `Merhaba, ${name}'e hoş geldiniz. Ben dijital asistanınızım; sorularınızda yardımcı olabilirim.`,
        kvkk: privacy ? `Mesajlarınız hizmet verebilmek amacıyla işlenir. Ayrıntı: ${privacy}` : "",
        devir: "Sizi ekibimize aktarıyorum, en kısa sürede bir arkadaşımız buradan dönüş yapacak.",
        hata: `Şu an kısa bir teknik sorun yaşıyoruz, lütfen birkaç dakika sonra tekrar yazın${phone ? ` ya da ${phone} numarasını arayın` : ""}.`,
      },
    };
  },
};
