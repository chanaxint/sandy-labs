/**
 * The questions every bot's setup opens with (the business itself). Asked once per
 * workspace: a second bot's setup starts with them already answered.
 */
import type { Localized } from "@/lib/i18n/types";
import type { Option, Question } from "@/lib/bots/setup/types";

export const sectorOptions: Option[] = [
  { id: "beauty", label: { en: "Beauty & wellness", tr: "Güzellik ve bakım" } },
  { id: "clinic", label: { en: "Clinic or health practice", tr: "Klinik, sağlık" } },
  { id: "food", label: { en: "Restaurant or café", tr: "Restoran, kafe" } },
  { id: "retail", label: { en: "Shop or online store", tr: "Mağaza, e-ticaret" } },
  { id: "auto", label: { en: "Car service", tr: "Oto servis" } },
  { id: "education", label: { en: "Courses & education", tr: "Kurs, eğitim" } },
  { id: "property", label: { en: "Real estate", tr: "Emlak" } },
  { id: "trade", label: { en: "Wholesale or manufacturing", tr: "Toptan, üretim" } },
];

export const sharedQuestions: Question[] = [
  {
    id: "name",
    kind: "text",
    title: { en: "What's your business called?", tr: "İşletmenizin adı ne?" },
    placeholder: { en: "e.g. Lavender Beauty Studio", tr: "ör. Lavanta Güzellik Merkezi" },
  },
  {
    id: "sector",
    kind: "choice",
    title: { en: "What kind of business is it?", tr: "Ne iş yapıyorsunuz?" },
    options: sectorOptions,
    other: true,
  },
  {
    id: "address",
    check: "address",
    kind: "text",
    title: { en: "Where can customers find you?", tr: "Müşteriler sizi nerede bulur?" },
    placeholder: { en: "Street, number, district / city", tr: "Cadde, numara, ilçe / il" },
    optional: true,
    skip: { en: "I only work online", tr: "Sadece internetten çalışıyorum" },
  },
  {
    id: "phone",
    check: "phone",
    kind: "text",
    input: "tel",
    title: { en: "Which number should customers call?", tr: "Müşteriler hangi numarayı arasın?" },
    placeholder: { en: "0216 000 00 00", tr: "0216 000 00 00" },
  },
  {
    id: "web",
    check: "url",
    kind: "text",
    input: "url",
    title: { en: "Do you have a website?", tr: "Bir web siteniz var mı?" },
    placeholder: { en: "yourbusiness.com", tr: "isletmeniz.com" },
    optional: true,
    skip: { en: "I don't have one", tr: "Web sitem yok" },
  },
];

/** Questions customers ask most, by kind of business: offered as a start for the FAQ. */
export const faqBySector: Record<string, Localized[]> = {
  beauty: [
    { en: "Do I need an appointment?", tr: "Randevu almam gerekiyor mu?" },
    { en: "Can I cancel or move my appointment?", tr: "Randevumu iptal edebilir veya erteleyebilir miyim?" },
    { en: "Which payment methods do you accept?", tr: "Ödeme seçenekleri neler?" },
    { en: "Is there parking?", tr: "Otopark var mı?" },
  ],
  clinic: [
    { en: "Do you work with insurance?", tr: "Anlaşmalı sigortalarınız var mı?" },
    { en: "How do I book an examination?", tr: "Muayene için nasıl randevu alırım?" },
    { en: "Which payment methods do you accept?", tr: "Ödeme seçenekleri neler?" },
  ],
  food: [
    { en: "Do you take reservations?", tr: "Rezervasyon alıyor musunuz?" },
    { en: "Do you deliver?", tr: "Paket servisiniz var mı?" },
    { en: "Do you have vegetarian options?", tr: "Vejetaryen seçenekleriniz var mı?" },
  ],
  retail: [
    { en: "How long does shipping take?", tr: "Kargo kaç günde gelir?" },
    { en: "How do returns work?", tr: "İade nasıl yapılıyor?" },
    { en: "Can I pay in instalments?", tr: "Taksit yapıyor musunuz?" },
  ],
  auto: [
    { en: "How long does a service take?", tr: "Bakım ne kadar sürüyor?" },
    { en: "Do you give a price before starting?", tr: "İşe başlamadan fiyat veriyor musunuz?" },
    { en: "Do you have a replacement car?", tr: "İkame araç veriyor musunuz?" },
  ],
  education: [
    { en: "When does the next course start?", tr: "Yeni dönem ne zaman başlıyor?" },
    { en: "Is there a trial lesson?", tr: "Deneme dersi var mı?" },
    { en: "Can I pay in instalments?", tr: "Taksitle ödeme yapabilir miyim?" },
  ],
  property: [
    { en: "Can I view the property this week?", tr: "Bu hafta evi görebilir miyim?" },
    { en: "What is your commission?", tr: "Komisyon oranınız nedir?" },
  ],
  trade: [
    { en: "What is the minimum order?", tr: "Minimum sipariş miktarı nedir?" },
    { en: "Do you deliver to my city?", tr: "Şehrime teslimat yapıyor musunuz?" },
    { en: "What are your payment terms?", tr: "Ödeme vadeniz nedir?" },
  ],
};

export const generalFaq: Localized[] = [
  { en: "Which payment methods do you accept?", tr: "Ödeme seçenekleri neler?" },
  { en: "When are you open?", tr: "Çalışma saatleriniz nedir?" },
];
