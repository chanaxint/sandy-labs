/**
 * What a customer subscribes to: one service on its own, or a bundle of services that
 * share one brand memory and one coordinated team. The home page, the service pages and
 * the start flow all read the offer from here.
 *
 * Prices are not set yet (`price: null`): the pages say so plainly instead of showing a
 * made-up figure. Nothing here takes payment; there is no billing backend yet.
 */
import type { Localized } from "@/lib/i18n/types";
import type { ServiceId } from "./services";

export type PlanId = ServiceId | "launch" | "growth" | "agency";

export type Plan = {
  id: PlanId;
  kind: "single" | "bundle";
  name: Localized;
  /** One line: who it is for. */
  pitch: Localized;
  /** The services it includes (a single plan: just its own). */
  services: ServiceId[];
  /** What the customer gets, in outcomes. */
  outcomes: Localized[];
  /** Monthly price in the launch currency; null until it is decided. */
  price: { amount: number; currency: "TRY" | "USD" | "EUR" } | null;
  /** Shown as the suggested choice. */
  featured?: boolean;
};

export const bundles: Plan[] = [
  {
    id: "launch",
    kind: "bundle",
    name: { en: "Launch", tr: "Başlangıç" },
    pitch: { en: "A new brand, ready to be seen.", tr: "Görünmeye hazır yeni bir marka." },
    services: ["presence", "sites"],
    outcomes: [
      { en: "Brand name, logo and identity", tr: "Marka ismi, logo ve kurumsal kimlik" },
      { en: "A website that carries them", tr: "Bunları taşıyan bir web sitesi" },
      { en: "First social media content", tr: "İlk sosyal medya içerikleri" },
    ],
    price: null,
  },
  {
    id: "growth",
    kind: "bundle",
    name: { en: "Growth", tr: "Büyüme" },
    pitch: { en: "A brand that is found and chosen.", tr: "Bulunan ve tercih edilen bir marka." },
    services: ["presence", "sites", "reach"],
    outcomes: [
      { en: "Everything in Launch", tr: "Başlangıç paketindeki her şey" },
      { en: "Ad creatives and funnels", tr: "Reklam kreatifleri ve funnel'lar" },
      { en: "SEO and campaign management", tr: "SEO ve kampanya yönetimi" },
    ],
    price: null,
    featured: true,
  },
  {
    id: "agency",
    kind: "bundle",
    name: { en: "Full agency", tr: "Tam ajans" },
    pitch: { en: "Your brand's own digital agency.", tr: "Markanın kendi dijital ajansı." },
    services: ["presence", "sites", "reach", "flow"],
    outcomes: [
      { en: "Everything in Growth", tr: "Büyüme paketindeki her şey" },
      { en: "Automations for content, social and sales", tr: "İçerik, sosyal medya ve satış otomasyonları" },
      { en: "One team working from one brand memory", tr: "Tek marka hafızasından çalışan tek ekip" },
    ],
    price: null,
  },
];

/** Shown where a price would be, until prices are set. */
export const pricePending: Localized = { en: "Pricing announced at launch", tr: "Fiyatlar lansmanda açıklanacak" };

export function formatPrice(plan: Plan, lang: "en" | "tr"): string {
  if (!plan.price) return pricePending[lang];
  const { amount, currency } = plan.price;
  const n = new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  return lang === "tr" ? `${n} / ay` : `${n} / month`;
}
