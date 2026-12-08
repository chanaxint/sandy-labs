/**
 * The legal documents (app/legal/[doc], components/legal/LegalPage.tsx): their addresses,
 * titles and section structure in English and Turkish.
 *
 * NOT PUBLISHED YET. A document is published only when (1) every company fact it needs is
 * in lib/site/company.ts and (2) its text has been written or reviewed by a lawyer and put in
 * its sections' `body` here, with `reviewed: true`. Until then its page shows a clear
 * "being prepared" notice and only the headings it will cover, never draft text that could
 * read as binding; it is kept out of the sitemap and marked noindex.
 *
 * Owner / lawyer checklist:
 *  - privacy: the KVKK (6698) disclosure notice (aydınlatma metni) and privacy policy: data
 *    controller, data categories, purposes, legal grounds, transfers (incl. abroad: hosting,
 *    database, e-mail, AI providers), retention, the data subject's rights (art. 11), how to
 *    apply; VERBIS status. Separate explicit consent (açık rıza) texts where needed.
 *  - terms: terms of use for the site and the subscription service, incl. AI-assisted work
 *    and the customer's approval of it.
 *  - cookies: what the site stores (today: the language choice and the start flow's draft in
 *    the browser's localStorage; once accounts are connected, the sign-in session cookies)
 *    and how to manage it; a consent banner if non-essential cookies are ever added.
 *  - distance-sales: the distance sales contract and the pre-information form (6502 and the
 *    Distance Contracts Regulation) for subscriptions, incl. withdrawal, renewal, cancellation.
 */
import type { CompanyFact } from "@/lib/site/company";
import { missingFacts } from "@/lib/site/company";
import type { Localized } from "@/lib/i18n/types";

export type LegalDocId = "privacy" | "terms" | "cookies" | "distance-sales";

export type LegalSection = {
  heading: Localized;
  /** The reviewed text, paragraph by paragraph; empty until a lawyer has approved it. */
  body: Localized[];
};

export type LegalDoc = {
  id: LegalDocId;
  route: `/legal/${LegalDocId}`;
  title: Localized;
  /** What the document is for, in one sentence (also the page's description). */
  purpose: Localized;
  sections: LegalSection[];
  /** The company facts the document cannot be published without. */
  requires: readonly CompanyFact[];
  /** True only once a lawyer has written or approved the text in `sections`. */
  reviewed: boolean;
};

const h = (en: string, tr: string): LegalSection => ({ heading: { en, tr }, body: [] });

export const legalDocs: LegalDoc[] = [
  {
    id: "privacy",
    route: "/legal/privacy",
    title: { en: "Privacy notice", tr: "KVKK aydınlatma metni ve gizlilik" },
    purpose: {
      en: "How Sandy Labs processes personal data, and your rights under the Turkish Personal Data Protection Law (KVKK).",
      tr: "Sandy Labs'in kişisel verileri nasıl işlediği ve 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamındaki haklarınız.",
    },
    sections: [
      h("Data controller", "Veri sorumlusu"),
      h("Personal data we process", "İşlenen kişisel veriler"),
      h("Purposes of processing", "İşleme amaçları"),
      h("Legal grounds", "Hukuki sebepler"),
      h("How data is collected", "Toplama yöntemleri"),
      h("Transfers, including abroad", "Aktarımlar ve yurt dışına aktarım"),
      h("Retention periods", "Saklama süreleri"),
      h("Your rights (KVKK article 11)", "Haklarınız (KVKK madde 11)"),
      h("How to apply", "Başvuru yolları"),
    ],
    requires: ["legalName", "address", "email", "kep", "verbis", "processors"],
    reviewed: false,
  },
  {
    id: "terms",
    route: "/legal/terms",
    title: { en: "Terms of use", tr: "Kullanım koşulları" },
    purpose: {
      en: "The terms for using the Sandy Labs site and its subscription services.",
      tr: "Sandy Labs sitesinin ve abonelik hizmetlerinin kullanım koşulları.",
    },
    sections: [
      h("Parties and scope", "Taraflar ve kapsam"),
      h("Accounts", "Hesaplar"),
      h("Subscriptions and services", "Abonelikler ve hizmetler"),
      h("Your content and brand memory", "İçerikleriniz ve marka hafızası"),
      h("AI-assisted work and your approval", "Yapay zekâ destekli işler ve onayınız"),
      h("Intellectual property", "Fikri mülkiyet"),
      h("Acceptable use", "Kabul edilebilir kullanım"),
      h("Liability", "Sorumluluk"),
      h("Changes and termination", "Değişiklikler ve fesih"),
      h("Governing law and disputes", "Uygulanacak hukuk ve uyuşmazlıklar"),
    ],
    requires: ["legalName", "address", "email"],
    reviewed: false,
  },
  {
    id: "cookies",
    route: "/legal/cookies",
    title: { en: "Cookie policy", tr: "Çerez politikası" },
    purpose: {
      en: "What the site stores in your browser, why, and how you can manage it.",
      tr: "Sitenin tarayıcınızda neleri, neden sakladığı ve bunları nasıl yönetebileceğiniz.",
    },
    sections: [
      h("Cookies and local storage", "Çerezler ve yerel depolama"),
      h("Strictly necessary", "Zorunlu olanlar"),
      h("Preferences", "Tercihler"),
      h("Analytics and marketing", "Analitik ve pazarlama"),
      h("Managing your choices", "Tercihlerinizi yönetme"),
    ],
    requires: ["legalName", "email"],
    reviewed: false,
  },
  {
    id: "distance-sales",
    route: "/legal/distance-sales",
    title: { en: "Distance sales contract", tr: "Mesafeli satış sözleşmesi" },
    purpose: {
      en: "The contract and pre-information for subscriptions bought online, under Turkish consumer law.",
      tr: "Çevrim içi satın alınan abonelikler için, 6502 sayılı Tüketicinin Korunması Hakkında Kanun kapsamındaki sözleşme ve ön bilgilendirme.",
    },
    sections: [
      h("Parties", "Taraflar"),
      h("Subject of the contract", "Sözleşmenin konusu"),
      h("Service, price and payment", "Hizmet, fiyat ve ödeme"),
      h("Start and performance of the service", "Hizmetin başlangıcı ve ifası"),
      h("Right of withdrawal", "Cayma hakkı"),
      h("Renewal and cancellation", "Yenileme ve iptal"),
      h("Pre-information form", "Ön bilgilendirme formu"),
      h("Disputes", "Uyuşmazlıklar"),
    ],
    requires: ["legalName", "address", "taxOffice", "taxNumber", "mersis", "email", "phone", "kep"],
    reviewed: false,
  },
];

export const legalIds = legalDocs.map((d) => d.id);

export const getLegalDoc = (id: string) => legalDocs.find((d) => d.id === id);

/** Published: reviewed text, every section filled, every required company fact provided. */
export function isPublished(doc: LegalDoc): boolean {
  return doc.reviewed && doc.sections.every((s) => s.body.length > 0) && missingFacts(doc.requires).length === 0;
}

/** The legal pages' shared copy. */
export const legalCopy = {
  eyebrow: { en: "Legal", tr: "Yasal" },
  status: { en: "Being prepared", tr: "Hazırlanıyor" },
  notice: {
    en: "This document is being prepared and will be published before launch.",
    tr: "Bu belge hazırlanıyor ve lansmandan önce yayımlanacak.",
  },
  noticeNote: {
    en: "Until then, nothing on this page is a binding legal text. The headings below only show what the document will cover.",
    tr: "O zamana kadar bu sayfadaki hiçbir şey bağlayıcı bir hukuki metin değildir. Aşağıdaki başlıklar yalnızca belgenin neleri kapsayacağını gösterir.",
  },
  outline: { en: "What it will cover", tr: "Kapsayacağı konular" },
  questions: { en: "Questions in the meantime? Write to us.", tr: "Bu arada sorunuz mu var? Bize yazın." },
  others: { en: "Other documents", tr: "Diğer belgeler" },
  footerTitle: { en: "Legal", tr: "Yasal" },
} as const;
