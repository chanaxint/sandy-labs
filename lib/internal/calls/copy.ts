import type { CallLeadStatus, CallOutcome } from "@/lib/db/types";
import type { Localized } from "@/lib/i18n/types";

/** The daily call list's words (the owner's internal tool, docs/call-list.md). */
export const callsCopy = {
  title: { en: "Today's calls", tr: "Bugünün aramaları" },
  summaryTitle: { en: "Calls by week", tr: "Haftalık arama özeti" },
  toSummary: { en: "Weekly summary", tr: "Haftalık özet" },
  toList: { en: "Today's list", tr: "Bugünün listesi" },
  loading: { en: "Fetching today's places…", tr: "Bugünün işletmeleri getiriliyor…" },
  weekend: { en: "No list at the weekend. Your next one is picked when you open this page on Monday.", tr: "Hafta sonu liste yok. Sıradaki listen pazartesi bu sayfayı açınca seçilir." },
  already: {
    en: "Today's list was opened already. Its names and numbers aren't kept, so opening it again fetches the places not called yet once more, and each counts against the month.",
    tr: "Bugünün listesi zaten açıldı. Adlar ve numaralar saklanmadığı için yeniden açmak henüz aranmamış işletmeleri yeniden getirir; her biri aylık sayıdan düşer.",
  },
  openAgain: { en: "Open it again", tr: "Yeniden aç" },
  keepOpen: { en: "Keep this page open while you call: closing it means fetching again.", tr: "Arama yaparken bu sayfayı açık tutun: kapatırsanız yeniden getirmek gerekir." },
  quota: { en: "Place Details this month: {used} of {cap}", tr: "Bu ay Place Details: {used} / {cap}" },
  quotaUsed: { en: "Place Details this month: {used}", tr: "Bu ay Place Details: {used}" },
  stopped: {
    en: "This month's limit ({cap}) is reached, so the list stopped here. It goes on next month, or when the manager raises the limit on the engine.",
    tr: "Bu ayın sınırına ({cap}) gelindi, liste burada durdu. Gelecek ay ya da yönetici motordaki sınırı yükseltince devam eder.",
  },
  skipped: { en: "Skipped: {closed} closed, {noPhone} with no phone number (marked, not picked again).", tr: "Atlananlar: {closed} kapalı, {noPhone} telefonsuz (işaretlendi, bir daha seçilmez)." },
  empty: {
    en: "No new places to call. The night search adds more: check which provinces it covers on the engine.",
    tr: "Aranacak yeni işletme yok. Gece taraması yenilerini ekler: motorda hangi illerin açık olduğuna bakın.",
  },
  notConfigured: {
    en: "The call list isn't connected yet: the engine needs its Google Places key and Supabase.",
    tr: "Arama listesi henüz bağlı değil: motora Google Places anahtarı ve Supabase girilmeli.",
  },
  failed: { en: "The list couldn't be fetched. Try again in a moment.", tr: "Liste getirilemedi. Biraz sonra yeniden deneyin." },
  call: { en: "Call", tr: "Ara" },
  website: { en: "Website", tr: "Web sitesi" },
  noName: { en: "(no name on Google)", tr: "(Google'da adı yok)" },
  done: { en: "Recorded", tr: "Kaydedildi" },
  calledBefore: { en: "Called today", tr: "Bugün arandı" },
  change: { en: "Change", tr: "Değiştir" },
  reasonTitle: { en: "Why not?", tr: "Neden hayır?" },
  reasonOther: { en: "Other reason", tr: "Başka bir neden" },
  nextStep: { en: "Next step (optional)", tr: "Sonraki adım (isteğe bağlı)" },
  notes: { en: "Notes (optional)", tr: "Notlar (isteğe bağlı)" },
  save: { en: "Save", tr: "Kaydet" },
  cancel: { en: "Cancel", tr: "Vazgeç" },
  saveFailed: { en: "Not saved. Try again.", tr: "Kaydedilmedi. Yeniden deneyin." },
  discoveryTitle: { en: "Discovery notes", tr: "Keşif notu" },
  discoverySaved: { en: "Notes saved", tr: "Not kaydedildi" },
  refusedNote: { en: "Taken off every list for good.", tr: "Bütün listelerden kalıcı olarak çıkarıldı." },
  // Google's attribution: the words "Google Maps", never translated or changed (Places API policies).
  attributionLabel: { en: "Places data:", tr: "İşletme bilgileri:" },
  privacy: {
    en: "Names, addresses and numbers come live from Google and are not stored; only the place's ID and your own notes are kept.",
    tr: "Ad, adres ve numaralar Google'dan anlık gelir ve saklanmaz; yalnızca işletmenin kimliği (place ID) ve sizin notlarınız tutulur.",
  },
  // The summary
  week: { en: "Week of {d}", tr: "{d} haftası" },
  calls: { en: "Calls", tr: "Arama" },
  reached: { en: "Reached", tr: "Ulaşılan" },
  meetings: { en: "Meetings", tr: "Görüşme" },
  customers: { en: "Customers", tr: "Müşteri" },
  topReasons: { en: "Top reasons for “no”", tr: "En sık “hayır” nedenleri" },
  noReasons: { en: "No “no” yet.", tr: "Henüz “hayır” yok." },
  noCalls: { en: "No calls recorded yet.", tr: "Henüz kayıtlı arama yok." },
  pipeline: { en: "All places", tr: "Bütün işletmeler" },
  searches: { en: "Searches done: {done} of {all}", tr: "Yapılan aramalar: {done} / {all}" },
  csv: { en: "Download the call log (CSV)", tr: "Arama kayıtlarını indir (CSV)" },
} satisfies Record<string, Localized>;

export type OutcomeButton = { id: CallOutcome; label: Localized; tone: "plain" | "good" | "stop" };

/** Every outcome's label (the log, the timeline). */
export const outcomeLabels: Record<CallOutcome, Localized> = {
  no_answer: { en: "No answer", tr: "Cevap yok" },
  busy: { en: "Busy", tr: "Meşgul" },
  callback: { en: "Call back", tr: "Tekrar ara" },
  interested: { en: "Interested → closer", tr: "İlgileniyor → closer'a" },
  meeting_set: { en: "Meeting set", tr: "Görüşme ayarlandı" },
  no: { en: "No", tr: "Hayır" },
  lost: { en: "Lost", tr: "Olmadı" },
  customer: { en: "Customer", tr: "Satış oldu" },
  do_not_call: { en: "Don't call again", tr: "Beni bir daha aramayın" },
};

const button = (id: CallOutcome, tone: OutcomeButton["tone"] = "plain"): OutcomeButton => ({ id, label: outcomeLabels[id], tone });

/** A cold caller's buttons (and the manager's on their own list). */
export const outcomes: OutcomeButton[] = [
  button("no_answer"),
  button("busy"),
  button("callback"),
  button("interested", "good"),
  button("no"),
  button("do_not_call", "stop"),
];

/** A closer's buttons on a place handed to them. */
export const closerOutcomes: OutcomeButton[] = [
  button("no_answer"),
  button("busy"),
  button("callback"),
  button("meeting_set", "good"),
  button("customer", "good"),
  button("lost"),
  button("do_not_call", "stop"),
];

export const statusLabels: Record<CallLeadStatus, Localized> = {
  new: { en: "Not called", tr: "Aranmadı" },
  called: { en: "Called", tr: "Arandı" },
  callback: { en: "Call back", tr: "Tekrar aranacak" },
  interested: { en: "With a closer", tr: "Closer'da" },
  meeting: { en: "Meeting", tr: "Görüşme" },
  customer: { en: "Customer", tr: "Müşteri" },
  lost: { en: "Lost", tr: "Olmadı" },
  closed: { en: "Closed", tr: "Kapalı" },
  no_phone: { en: "No phone", tr: "Telefonsuz" },
  refused: { en: "Refused", tr: "Ret" },
};

/** Common reasons for a "no", one tap each (kept in Turkish: they are the owner's sales log). */
export const noReasons = [
  "İhtiyacı yok",
  "Zaten bir programı var",
  "Fiyat yüksek",
  "Şimdi zamanı yok",
  "Karar veren o değil",
  "Teknolojiye güvenmiyor",
];

export const discoveryFields: { id: "last_problem" | "current_solution" | "its_cost" | "last_stockout" | "how_orders_are_calculated" | "accounting_software"; label: Localized }[] = [
  { id: "last_problem", label: { en: "The last time the problem hit", tr: "Sorunu en son ne zaman yaşadı?" } },
  { id: "current_solution", label: { en: "How it's solved now", tr: "Şimdi nasıl çözüyor?" } },
  { id: "its_cost", label: { en: "What it costs them", tr: "Bu ona neye mal oluyor?" } },
  { id: "last_stockout", label: { en: "The last time stock was left over or ran out", tr: "En son ne zaman elde mal kaldı ya da mal bitti?" } },
  { id: "how_orders_are_calculated", label: { en: "How orders are worked out", tr: "Siparişi nasıl hesaplıyor?" } },
  { id: "accounting_software", label: { en: "Accounting software", tr: "Muhasebe programı" } },
];

export const excelAnswers: { id: "yes" | "no" | "unknown"; label: Localized }[] = [
  { id: "yes", label: { en: "Yes", tr: "Evet" } },
  { id: "no", label: { en: "No", tr: "Hayır" } },
  { id: "unknown", label: { en: "Don't know", tr: "Bilmiyor" } },
];
export const excelQuestion: Localized = { en: "Can they export to Excel?", tr: "Excel'e aktarabiliyor mu?" };
