/**
 * The knowledge assistant's setup. Its answers become the engine's `bilgi.yaml` shape: whose
 * documents these are, which kinds it will search, and the questions the team asks most (used
 * as examples). The documents themselves are uploaded once the workspace opens. Key names follow
 * the draft in docs/business-bots-platform.md.
 */
import { list, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const kinds: Record<string, string> = {
  procedures: "Prosedürler ve talimatlar",
  prices: "Fiyat listeleri",
  rules: "Yönetmelikler ve mevzuat",
  products: "Ürün ve teknik dokümanlar",
  hr: "Personel el kitabı",
};

export const knowledgeSetup: BotSetup = {
  bot: "knowledge",
  name: { en: "Knowledge assistant", tr: "Bilgi asistanı" },
  intro: {
    title: { en: "Let's give your team answers in seconds.", tr: "Ekibiniz cevabı saniyeler içinde bulsun." },
    body: {
      en: "Your team asks in plain words; it answers from your own documents and shows the page each answer comes from. If the answer isn't in them, it says so.",
      tr: "Ekibiniz düz bir cümleyle sorar; sizin belgelerinizden cevap verir ve her cevabın geldiği sayfayı gösterir. Belgelerde yoksa yok der.",
    },
    minutes: 2,
  },
  review: { en: "Here's what your team will be able to ask.", tr: "Ekibiniz bunları sorabilecek." },
  questions: [
    ...sharedQuestions,
    {
      id: "docs",
      kind: "multi",
      title: { en: "Which documents should it know?", tr: "Hangi belgeleri bilsin?" },
      help: { en: "You upload them once your workspace opens.", tr: "Çalışma alanınız açılınca yüklersiniz." },
      defaults: ["procedures", "prices"],
      options: [
        { id: "procedures", label: { en: "Procedures and instructions", tr: "Prosedürler ve talimatlar" } },
        { id: "prices", label: { en: "Price lists", tr: "Fiyat listeleri" } },
        { id: "rules", label: { en: "Regulations", tr: "Yönetmelikler ve mevzuat" } },
        { id: "products", label: { en: "Product and technical sheets", tr: "Ürün ve teknik dokümanlar" } },
        { id: "hr", label: { en: "Staff handbook", tr: "Personel el kitabı" } },
      ],
    },
    {
      id: "examples",
      kind: "list",
      title: { en: "What does your team ask most?", tr: "Ekibiniz en çok neyi soruyor?" },
      help: { en: "Up to five. It learns your words from them.", tr: "En fazla beş tane. Sizin kelimelerinizi bunlardan öğrenir." },
      placeholder: { en: "e.g. How many days of leave do new staff get?", tr: "ör. Yeni başlayan kaç gün izin kullanır?" },
    },
    {
      id: "source",
      kind: "multi",
      title: { en: "Where are the documents?", tr: "Belgeler nerede duruyor?" },
      defaults: ["upload"],
      options: [
        { id: "upload", label: { en: "I'll upload them", tr: "Ben yüklerim" }, hint: { en: "PDF, Word, Excel.", tr: "PDF, Word, Excel." } },
        { id: "drive", label: { en: "A Google Drive folder", tr: "Bir Google Drive klasörü" }, soon: true },
        { id: "onedrive", label: { en: "A OneDrive folder", tr: "Bir OneDrive klasörü" }, soon: true },
      ],
    },
  ],
  toSettings(a) {
    return {
      firma: { ad: str(a, "name"), sektor: str(a, "sector") },
      belge_turleri: list(a, "docs").map((id) => kinds[id]).filter(Boolean),
      ornek_sorular: list(a, "examples").slice(0, 5),
      kaynak: list(a, "source"),
    };
  },
};
