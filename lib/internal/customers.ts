/**
 * The manager's Customers page (/internal/customers, migration 0014; docs/billing-iyzico.md
 * "Paid by hand"): every brand on the site, where its bots stand, and the bots opened by hand
 * until a day once a customer has paid by transfer. Pure: the page, the route and the unit
 * tests share it.
 */
import { customOfferId, offers } from "@/lib/billing/catalog";
import { standing } from "@/lib/billing/status";
import type { BotSubscriptionStatus } from "@/lib/db/types";
import { businessBotIds, type BusinessBotId } from "@/lib/bots/ids";

export type BrandAccess = {
  workspace_id: string;
  brand_name: string | null;
  sector: string | null;
  created_at: string;
  owner_email: string | null;
  status: BotSubscriptionStatus | null;
  provider: "iyzico" | "manual" | null;
  offer: string | null;
  bots: string[] | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  note: string | null;
  installs: string[];
};

export type AccessKind = "none" | "trial" | "trial_over" | "manual" | "iyzico" | "stopped";

/** Where a brand's bots stand, in the manager's words. */
export function accessOf(b: BrandAccess, now = Date.now()): { kind: AccessKind; until: string | null } {
  if (!b.status) return { kind: "none", until: null };
  const s = standing({ status: b.status, trial_ends_at: b.trial_ends_at, current_period_end: b.current_period_end, provider: b.provider }, now);
  switch (s.kind) {
    case "trial":
      return { kind: "trial", until: s.endsAt };
    case "trial_over":
      return { kind: "trial_over", until: s.endedAt };
    case "paid":
      return { kind: s.manual ? "manual" : "iyzico", until: s.periodEnd };
    case "ending":
      return { kind: b.provider === "manual" ? "manual" : "iyzico", until: s.until };
    case "none":
      return { kind: "none", until: null };
    default:
      return { kind: "stopped", until: b.current_period_end };
  }
}

/** The package these exact bots make, else the custom set. */
export function offerFor(bots: readonly string[]): string {
  const set = new Set(bots);
  const match = offers.find((o) => o.bots.length === set.size && o.bots.every((b) => set.has(b)));
  return match?.id ?? customOfferId;
}

export const cleanBots = (bots: readonly string[]): BusinessBotId[] =>
  businessBotIds.filter((b) => bots.includes(b));

/** A day `months` months after `from` (YYYY-MM-DD, Istanbul), for the quick picks. */
export function monthsAhead(months: number, from = new Date()): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(from);
  const d = new Date(`${today}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

export const customersCopy = {
  nav: { en: "Customers", tr: "Müşteriler" },
  title: { en: "Customers", tr: "Müşteriler" },
  lede: {
    en: "Every brand that signed up. When a customer has paid by transfer, open their bots until the day they've paid for; on that day the bots stop by themselves.",
    tr: "Kayıt olan her marka. Müşteri havaleyle ödediğinde botlarını ödediği güne kadar açın; o gün botlar kendiliğinden durur.",
  },
  search: { en: "Search brand or e-mail", tr: "Marka ya da e-posta ara" },
  empty: { en: "No brand has signed up yet.", tr: "Henüz kayıt olan marka yok." },
  noMatch: { en: "Nothing matches.", tr: "Eşleşen yok." },
  unnamed: { en: "(no name yet)", tr: "(henüz adı yok)" },
  setUp: { en: "Set up", tr: "Kurulan" },
  noneSetUp: { en: "no bots set up yet", tr: "henüz kurulan bot yok" },
  kinds: {
    none: { en: "No plan", tr: "Plan yok" },
    trial: { en: "Free trial until {date}", tr: "{date} tarihine kadar ücretsiz deneme" },
    trial_over: { en: "Trial ended {date}", tr: "Deneme {date} tarihinde bitti" },
    manual: { en: "Paid by transfer, open until {date}", tr: "Havaleyle ödendi, {date} tarihine kadar açık" },
    iyzico: { en: "Paid through iyzico (until {date})", tr: "iyzico ile ödüyor ({date} tarihine kadar)" },
    stopped: { en: "Stopped", tr: "Durdu" },
  },
  open: { en: "Open bots", tr: "Botları aç" },
  extend: { en: "Change or extend", tr: "Değiştir ya da uzat" },
  close: { en: "Close", tr: "Kapat" },
  packages: { en: "A package", tr: "Bir paket" },
  bots: { en: "Bots", tr: "Botlar" },
  custom: { en: "A set of its own: its limits are those of each package it touches, added up.", tr: "Kendine özel set: limitleri dokunduğu paketlerin limitlerinin toplamı." },
  until: { en: "Open until (this day included)", tr: "Şu güne kadar açık (bu gün dahil)" },
  months: { en: "+{n} mo", tr: "+{n} ay" },
  note: { en: "Note (invoice no., amount)", tr: "Not (fatura no, tutar)" },
  save: { en: "Save", tr: "Kaydet" },
  saved: {
    en: "Saved. The customer presses \"Put it to work\" on their Bots tab for any bot that was paused.",
    tr: "Kaydedildi. Duran botlar için müşteri, Botlar sekmesinde \"Çalıştır\"a basar.",
  },
  end: { en: "End now", tr: "Şimdi kapat" },
  endConfirm: { en: "Close this brand's bots now?", tr: "Bu markanın botları şimdi kapatılsın mı?" },
  ended: { en: "Ended.", tr: "Kapatıldı." },
  iyzicoNote: { en: "This brand pays through iyzico: its plan is changed there, not here.", tr: "Bu marka iyzico ile ödüyor: planı burada değil, iyzico'da değişir." },
  pickBot: { en: "Pick at least one bot.", tr: "En az bir bot seçin." },
  errors: {
    invalid: { en: "Check the day (today to 400 days ahead) and the bots.", tr: "Tarihi (bugünden en fazla 400 gün sonrası) ve botları kontrol edin." },
    iyzico: { en: "This brand pays through iyzico.", tr: "Bu marka iyzico ile ödüyor." },
    generic: { en: "That didn't save. Try again.", tr: "Kaydedilemedi. Tekrar deneyin." },
  },
} as const;
