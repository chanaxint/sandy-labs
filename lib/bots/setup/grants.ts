/**
 * The grant applications helper's setup. Its answers become the engine's `tesvik.yaml` shape:
 * who prepares the applications and the company's standing details, which every programme's
 * guide is checked against. Key names follow the draft in docs/business-bots-platform.md.
 */
import { num, str, sectorTr } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const turnover: Record<string, string> = { s: "10 milyon TL altı", m: "10–100 milyon TL", l: "100 milyon TL üstü" };

export const grantsSetup: BotSetup = {
  bot: "grants",
  name: { en: "Grant applications", tr: "Destek başvurusu" },
  intro: {
    title: { en: "Let's not miss a grant you qualify for.", tr: "Hak ettiğiniz desteği kaçırmayalım." },
    body: {
      en: "Give it a programme's guide: it turns the conditions into a checklist with page numbers, checks them against your company, and drafts the application.",
      tr: "Bir destek programının rehberini verin: şartları sayfa numaralarıyla listeye çevirir, şirketinizle karşılaştırır ve başvuru taslağını yazar.",
    },
    minutes: 3,
  },
  review: { en: "Here's what every guide is checked against.", tr: "Her rehber bunlarla karşılaştırılacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "preparer",
      kind: "text",
      title: { en: "Who prepares the applications?", tr: "Başvuruları kim hazırlıyor?" },
      help: { en: "Your own company, or the consultancy that applies for you.", tr: "Şirketinizin kendisi ya da sizin adınıza başvuran danışmanlık firması." },
      placeholder: { en: "e.g. our own team", tr: "ör. kendi ekibimiz" },
    },
    {
      id: "nace",
      check: "nace",
      kind: "text",
      title: { en: "Your NACE code?", tr: "NACE kodunuz?" },
      help: { en: "On your tax certificate. Skip it if you don't know.", tr: "Vergi levhanızda yazar. Bilmiyorsanız geçin." },
      placeholder: { en: "e.g. 96.02.02", tr: "ör. 96.02.02" },
      optional: true,
    },
    {
      id: "city",
      check: "place",
      kind: "text",
      title: { en: "Which city is the company registered in?", tr: "Şirket hangi ilde kayıtlı?" },
      placeholder: { en: "e.g. İstanbul", tr: "ör. İstanbul" },
    },
    { id: "founded", kind: "number", title: { en: "When was it founded?", tr: "Hangi yıl kuruldu?" }, unit: { en: "year", tr: "yılı" }, min: 1950, max: 2026, step: 1, initial: 2018 },
    { id: "staff", kind: "number", title: { en: "How many people work there?", tr: "Kaç kişi çalışıyor?" }, unit: { en: "people", tr: "kişi" }, min: 1, max: 5000, step: 1, initial: 5 },
    {
      id: "turnover",
      kind: "choice",
      title: { en: "Last year's turnover, roughly?", tr: "Geçen yılki cironuz, yaklaşık?" },
      help: { en: "Many programmes depend on it.", tr: "Çoğu programın şartı buna bağlı." },
      options: [
        { id: "s", label: { en: "Under 10 million TL", tr: "10 milyon TL altı" } },
        { id: "m", label: { en: "10–100 million TL", tr: "10–100 milyon TL" } },
        { id: "l", label: { en: "Over 100 million TL", tr: "100 milyon TL üstü" } },
      ],
    },
  ],
  toSettings(a) {
    return {
      hazirlayan: str(a, "preparer"),
      firma: {
        ad: str(a, "name"),
        sektor: sectorTr(a),
        nace: str(a, "nace"),
        il: str(a, "city"),
        kurulus_yili: num(a, "founded", 0) || null,
        calisan: num(a, "staff", 0) || null,
        ciro: turnover[str(a, "turnover")] ?? "",
      },
    };
  },
};
