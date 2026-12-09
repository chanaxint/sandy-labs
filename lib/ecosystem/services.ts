/**
 * The Sandy Labs ecosystem: four connected modules of one brand, not four companies.
 * Everything the site shows about a service (its page, its card, the menu, the footer)
 * comes from here, so a service is added or changed in one place.
 *
 * The business model: a customer subscribes to one service on its own, or to a bundle
 * (lib/ecosystem/plans.ts). Each service names its part of the brand's coordinated team in
 * Sandy Platform (`platformModule`, in development). Nothing here talks to a backend;
 * there is none yet.
 */
import type { Localized } from "@/lib/i18n/types";

export type ServiceId = "sites" | "reach" | "presence" | "flow";

export type ServiceCategory = {
  id: string;
  name: Localized;
  /** One line on what it covers. */
  note: Localized;
};

export type Service = {
  id: ServiceId;
  /** The product name, the same in every language. */
  name: string;
  /** Its page (app/[service]/page.tsx). */
  route: `/${ServiceId}`;
  /** Its place in the ecosystem, as shown ("01" … "04"). */
  index: string;
  /** Its own colour within the shared palette: `base` for marks and lines, `soft` for grounds. */
  accent: { base: string; soft: string };
  /** One line: what it is for. */
  tagline: Localized;
  /** Two sentences at most: what it does for a brand. */
  summary: Localized;
  categories: ServiceCategory[];
  /** The main call to action on its page. */
  cta: { label: Localized; href: string };
  /** Its part of the brand's team in Sandy Platform, working from the brand memory (in development). */
  platformModule: Localized;
};

export const services: Service[] = [
  {
    id: "sites",
    name: "SandySites",
    route: "/sites",
    index: "01",
    accent: { base: "#a9743f", soft: "#f1e4d2" },
    tagline: { en: "A website that carries your brand.", tr: "Markanı taşıyan bir web sitesi." },
    summary: {
      en: "From a first version shaped with AI to a fully custom, cinematic site or an online store: the place your brand is seen, kept up to date as it grows.",
      tr: "Yapay zekâyla şekillenen ilk halinden tamamen özel, sinematik bir siteye ya da online mağazaya: markanın görüldüğü yer, marka büyüdükçe güncel kalır.",
    },
    categories: [
      {
        id: "first-version",
        name: { en: "AI-assisted first version", tr: "Yapay zekâ destekli ilk versiyon" },
        note: { en: "Tell us about your brand and see a first version of your site take shape.", tr: "Markanı anlat, sitenin ilk halinin şekillendiğini gör." },
      },
      {
        id: "custom",
        name: { en: "Custom websites", tr: "Özel web siteleri" },
        note: { en: "Designed and built around your brand, page by page.", tr: "Markana göre, sayfa sayfa tasarlanır ve geliştirilir." },
      },
      {
        id: "cinematic",
        name: { en: "Cinematic websites", tr: "Sinematik web siteleri" },
        note: { en: "Your story told frame by frame as the visitor scrolls.", tr: "Ziyaretçi kaydırdıkça kare kare anlatılan hikâyen." },
      },
      {
        id: "ecommerce",
        name: { en: "E-commerce", tr: "E-ticaret" },
        note: { en: "Stores that show your products well and make buying simple.", tr: "Ürünlerini iyi gösteren, satın almayı kolaylaştıran mağazalar." },
      },
      {
        id: "care",
        name: { en: "Updates as you grow", tr: "Büyüdükçe güncellemeler" },
        note: { en: "New pages, offers and content added as your brand moves on.", tr: "Markan ilerledikçe yeni sayfalar, teklifler ve içerikler eklenir." },
      },
    ],
    cta: { label: { en: "Start with SandySites", tr: "SandySites ile başla" }, href: "/#create" },
    platformModule: { en: "Builds and updates your site from your brand memory", tr: "Siteni marka hafızandan kurar ve günceller" },
  },
  {
    id: "reach",
    name: "SandyReach",
    route: "/reach",
    index: "02",
    accent: { base: "#5b7a63", soft: "#e2e9df" },
    tagline: { en: "Be found and chosen by the people looking for you.", tr: "Seni arayanlar seni bulsun ve seçsin." },
    summary: {
      en: "Ad creatives, ad funnels, SEO and campaigns that bring the right people to your brand and lead them to act, measured as they go.",
      tr: "Markana doğru insanları getiren ve onları harekete geçiren reklam kreatifleri, reklam funnel'ları, SEO ve kampanyalar; yol boyunca ölçülerek.",
    },
    categories: [
      {
        id: "ad-creatives",
        name: { en: "Ad creatives", tr: "Reklam kreatifleri" },
        note: { en: "Images, videos and copy for your ads, in your brand's look and voice.", tr: "Markanın görünümü ve sesiyle reklamların için görseller, videolar ve metinler." },
      },
      {
        id: "ad-funnels",
        name: { en: "Ad funnels", tr: "Reklam funnel'ları" },
        note: { en: "The path from an ad to a sale: landing pages, offers and follow-ups.", tr: "Reklamdan satışa giden yol: açılış sayfaları, teklifler ve takipler." },
      },
      {
        id: "seo-geo",
        name: { en: "SEO & GEO", tr: "SEO & GEO" },
        note: { en: "Visible in search engines and in the answers of AI assistants.", tr: "Arama motorlarında ve yapay zekâ asistanlarının yanıtlarında görünür olmak." },
      },
      {
        id: "campaigns",
        name: { en: "Campaign management", tr: "Kampanya yönetimi" },
        note: { en: "Campaigns run, watched and adjusted week by week.", tr: "Kampanyaların haftadan haftaya yürütülmesi, izlenmesi ve ayarlanması." },
      },
      {
        id: "performance",
        name: { en: "Performance reports", tr: "Performans raporları" },
        note: { en: "Clear reports on what works, where the budget goes and what comes next.", tr: "Neyin işe yaradığını, bütçenin nereye gittiğini ve sırada ne olduğunu gösteren net raporlar." },
      },
    ],
    cta: { label: { en: "Start with SandyReach", tr: "SandyReach ile başla" }, href: "/#create" },
    platformModule: { en: "Plans ads and search from what your brand already knows", tr: "Reklam ve aramayı markanın bildiklerinden planlar" },
  },
  {
    id: "presence",
    name: "SandyPresence",
    route: "/presence",
    index: "03",
    accent: { base: "#a5645a", soft: "#f0e0da" },
    tagline: { en: "A name, a face and a voice people remember.", tr: "Akılda kalan bir isim, bir yüz ve bir ses." },
    summary: {
      en: "Your brand name, logo, corporate identity and social media content, shaped as one so your brand looks and sounds like itself everywhere.",
      tr: "Marka ismin, logon, kurumsal kimliğin ve sosyal medya içeriklerin tek bir bütün olarak; markan her yerde kendisi gibi görünsün, kendisi gibi konuşsun.",
    },
    categories: [
      {
        id: "brand-name",
        name: { en: "Brand name", tr: "Marka ismi" },
        note: { en: "A name that is easy to say, easy to remember and fits what you do.", tr: "Söylemesi ve hatırlaması kolay, yaptığın işe uyan bir isim." },
      },
      {
        id: "logo",
        name: { en: "Logo", tr: "Logo" },
        note: { en: "A mark that is unmistakably yours, on every size and surface.", tr: "Her boyutta ve her yüzeyde tartışmasız sana ait bir işaret." },
      },
      {
        id: "identity",
        name: { en: "Corporate identity", tr: "Kurumsal kimlik" },
        note: { en: "Colours, type, imagery and guidelines that hold everything together.", tr: "Her şeyi bir arada tutan renkler, yazı karakterleri, görseller ve kurallar." },
      },
      {
        id: "voice",
        name: { en: "Brand strategy & voice", tr: "Marka stratejisi ve dili" },
        note: { en: "What your brand stands for, who it speaks to and how it sounds.", tr: "Markanın neyi temsil ettiği, kime seslendiği ve nasıl konuştuğu." },
      },
      {
        id: "social-content",
        name: { en: "Social media content", tr: "Sosyal medya içerikleri" },
        note: { en: "Posts, stories and short videos planned and made in your brand's voice.", tr: "Markanın sesiyle planlanan ve hazırlanan gönderiler, hikâyeler ve kısa videolar." },
      },
    ],
    cta: { label: { en: "Start with SandyPresence", tr: "SandyPresence ile başla" }, href: "/#create" },
    platformModule: { en: "Keeps your name, identity and voice consistent", tr: "İsmini, kimliğini ve dilini tutarlı tutar" },
  },
  {
    id: "flow",
    name: "SandyFlow",
    route: "/flow",
    index: "04",
    accent: { base: "#4b6f8c", soft: "#dfe7ee" },
    tagline: { en: "The work behind your brand, kept moving.", tr: "Markanın arkasındaki işler, aksamadan sürer." },
    summary: {
      en: "Automations that take on the repetitive work around your brand, and agents that work together from its memory instead of starting from zero.",
      tr: "Markanın etrafındaki tekrar eden işleri üstlenen otomasyonlar ve sıfırdan başlamak yerine markanın hafızasından birlikte çalışan ajanlar.",
    },
    categories: [
      {
        id: "team",
        name: { en: "A coordinated team", tr: "Koordineli bir ekip" },
        note: { en: "Agents that hand work to each other, not separate tools you have to connect.", tr: "Birbirine iş devreden ajanlar; senin bağlaman gereken ayrı araçlar değil." },
      },
      {
        id: "memory",
        name: { en: "Brand memory", tr: "Marka hafızası" },
        note: { en: "Your strategy, past decisions and files, kept where every piece of work starts.", tr: "Stratejin, geçmiş kararların ve dosyaların; her işin başladığı yerde durur." },
      },
      {
        id: "content",
        name: { en: "Content & social automation", tr: "İçerik ve sosyal medya otomasyonu" },
        note: { en: "Drafts, scheduling and publishing kept moving, with you approving.", tr: "Taslaklar, planlama ve yayınlama aksamadan sürer; onay sende." },
      },
      {
        id: "workflows",
        name: { en: "Sales & workflow automation", tr: "Satış ve iş akışı otomasyonu" },
        note: { en: "Leads, replies and follow-ups that happen on their own, in the right order.", tr: "Doğru sırayla kendiliğinden ilerleyen talepler, yanıtlar ve takipler." },
      },
      {
        id: "bots",
        name: { en: "Ready-made business bots", tr: "Hazır iş botları" },
        note: { en: "Invoices, collections, quotes, reports and customer messages, handled with your files and rules.", tr: "Faturalar, tahsilat, teklifler, raporlar ve müşteri mesajları; senin dosyaların ve kurallarınla." },
      },
      {
        id: "integrations",
        name: { en: "Business integrations", tr: "İş entegrasyonları" },
        note: { en: "Your tools connected, so information goes where it is needed.", tr: "Araçların birbirine bağlı; bilgi ihtiyaç duyulan yere gider." },
      },
    ],
    cta: { label: { en: "Start with SandyFlow", tr: "SandyFlow ile başla" }, href: "/#create" },
    platformModule: { en: "Connects the team and runs the routine work", tr: "Ekibi birbirine bağlar, rutin işleri yürütür" },
  },
];

export const serviceIds = services.map((s) => s.id);

export function getService(id: string): Service | undefined {
  return services.find((s) => s.id === id);
}
