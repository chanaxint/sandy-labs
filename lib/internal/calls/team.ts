import type { CallLogRow, CallRole } from "@/lib/db/types";
import type { Localized } from "@/lib/i18n/types";
import { istanbulDay } from "./summary";

/**
 * Each person's numbers from the call log (docs/call-list.md "The team"): calls, reached
 * (anything but no answer or busy), call-backs set, places handed to a closer, meetings,
 * sales and lost deals, and the two rates that matter: a caller's calls → interested, a
 * closer's handed → won. Only from our own log; nothing from Google.
 */
export type PersonStats = {
  user_id: string;
  name: string;
  role: CallRole | null;
  calls: number;
  reached: number;
  callbacks: number;
  interested: number;
  meetings: number;
  won: number;
  lost: number;
  /** places handed to this person (as a closer) in the period */
  received: number;
  /** seconds talked, over the calls where someone answered */
  talkSeconds: number;
  talked: number;
};

export type Period = "today" | "week" | "month";
export const periodDays: Record<Period, number> = { today: 1, week: 7, month: 30 };

/** The first Istanbul day a period counts (today: today; week: the last 7 days; month: the last 30). */
export function periodStart(period: Period, now = Date.now()): string {
  return istanbulDay(new Date(now - (periodDays[period] - 1) * 24 * 3600 * 1000).toISOString());
}

type Log = Pick<CallLogRow, "called_at" | "outcome" | "created_by" | "closer_id"> & Partial<Pick<CallLogRow, "talk_seconds">>;

export function personStats(
  logs: Log[],
  team: { user_id: string; display_name: string; role: CallRole; active: boolean }[],
  fromDay: string,
): PersonStats[] {
  const by = new Map<string, PersonStats>();
  const person = (id: string) => {
    let p = by.get(id);
    if (!p) {
      const m = team.find((t) => t.user_id === id);
      p = { user_id: id, name: m?.display_name ?? "?", role: m?.role ?? null, calls: 0, reached: 0, callbacks: 0, interested: 0, meetings: 0, won: 0, lost: 0, received: 0, talkSeconds: 0, talked: 0 };
      by.set(id, p);
    }
    return p;
  };
  for (const m of team) if (m.active) person(m.user_id);
  for (const log of logs) {
    if (istanbulDay(log.called_at) < fromDay) continue;
    if (log.created_by) {
      const p = person(log.created_by);
      p.calls += 1;
      if (log.outcome !== "no_answer" && log.outcome !== "busy") p.reached += 1;
      if (log.outcome === "callback") p.callbacks += 1;
      if (log.outcome === "interested") p.interested += 1;
      if (log.outcome === "meeting_set") p.meetings += 1;
      if (log.outcome === "customer") p.won += 1;
      if (log.outcome === "lost") p.lost += 1;
      if (typeof log.talk_seconds === "number") {
        p.talkSeconds += log.talk_seconds;
        p.talked += 1;
      }
    }
    if (log.outcome === "interested" && log.closer_id) person(log.closer_id).received += 1;
  }
  const order: Record<string, number> = { caller: 0, closer: 1, manager: 2 };
  return [...by.values()].sort((a, b) => (order[a.role ?? ""] ?? 3) - (order[b.role ?? ""] ?? 3) || b.calls - a.calls || a.name.localeCompare(b.name, "tr"));
}

/** Talk time as "1 sa 5 dk" / "1 h 5 min" (minutes rounded). */
export function talkLabel(seconds: number, lang: "en" | "tr"): string {
  const m = Math.round(seconds / 60);
  const h = Math.floor(m / 60);
  const unit = lang === "tr" ? ["sa", "dk"] : ["h", "min"];
  return h ? `${h} ${unit[0]} ${m % 60} ${unit[1]}` : `${m} ${unit[1]}`;
}

/** A rate as a whole percent, or null when there is nothing to divide by. */
export function rate(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

export const roleLabels: Record<CallRole, Localized> = {
  manager: { en: "Manager", tr: "Yönetici" },
  caller: { en: "Cold caller", tr: "Cold caller" },
  closer: { en: "Closer", tr: "Closer" },
};

export const teamCopy = {
  navList: { en: "My list", tr: "Listem" },
  boardTitle: { en: "Leaderboard", tr: "Sıralama" },
  boardToday: { en: "Today", tr: "Bugün" },
  boardWeek: { en: "This week", tr: "Bu hafta" },
  boardEmpty: { en: "No one on the team yet.", tr: "Ekipte henüz kimse yok." },
  boardYou: { en: "You're {rank} of {n} · {calls} calls", tr: "{n} kişide {rank}. · {calls} arama" },
  boardReached: { en: "reached", tr: "ulaşılan" },
  boardHanded: { en: "handed over", tr: "devredilen" },
  boardWon: { en: "sales", tr: "satış" },
  myDay: { en: "Your day", tr: "Senin günün" },
  left: { en: "left on the list", tr: "listede kalan" },
  navQueue: { en: "Closer queue", tr: "Closer kuyruğu" },
  navNumbers: { en: "Numbers", tr: "Rakamlar" },
  navTeam: { en: "Team", tr: "Ekip" },
  // Handing over, calling back
  pickCloser: { en: "Which closer?", tr: "Hangi closer'a?" },
  noClosers: { en: "No closer on the team yet: the manager adds one on the Team page.", tr: "Ekipte henüz closer yok: yönetici Ekip sayfasından ekler." },
  handNote: { en: "What did they say? (the closer reads this)", tr: "Ne dedi? (closer bunu okur)" },
  handOver: { en: "Hand over", tr: "Devret" },
  when: { en: "When?", tr: "Ne zaman?" },
  tomorrow: { en: "Tomorrow", tr: "Yarın" },
  inTwoDays: { en: "In 2 days", tr: "2 gün sonra" },
  nextWeek: { en: "Next week", tr: "Gelecek hafta" },
  pickDate: { en: "Date and time", tr: "Tarih ve saat" },
  callbackBadge: { en: "Call back", tr: "Tekrar arama" },
  talkMinutes: { en: "How many minutes did you talk?", tr: "Kaç dakika konuştunuz?" },
  minutesShort: { en: "min", tr: "dk" },
  estimated: { en: "Estimated from when you pressed Call; correct it if it's off.", tr: "Ara'ya bastığın andan tahmin edildi; farklıysa düzelt." },
  talk: { en: "Talk time", tr: "Konuşma" },
  avgTalk: { en: "Per call", tr: "Görüşme başı" },
  handedTo: { en: "Handed to {name}", tr: "{name} adlı closer'a devredildi" },
  lostReason: { en: "Why not?", tr: "Neden olmadı?" },
  // The closer queue
  queueTitle: { en: "Closer queue", tr: "Closer kuyruğu" },
  queueEmpty: { en: "Nothing handed to you yet.", tr: "Sana henüz devredilmiş işletme yok." },
  queueAllEmpty: { en: "No place is with a closer right now.", tr: "Şu an closer'da bekleyen işletme yok." },
  fetchDetails: { en: "Get names and numbers", tr: "Ad ve numaraları getir" },
  fetching: { en: "Fetching…", tr: "Getiriliyor…" },
  fetchNote: {
    en: "Names and numbers come live from Google each time (each place counts against the month) and stay on this page only.",
    tr: "Ad ve numaralar her seferinde Google'dan anlık gelir (her işletme aylık sayıdan düşer) ve yalnızca bu sayfada kalır.",
  },
  from: { en: "From {name}", tr: "Getiren: {name}" },
  meetingAt: { en: "Meeting: {when}", tr: "Görüşme: {when}" },
  callbackAt: { en: "Call back: {when}", tr: "Tekrar ara: {when}" },
  history: { en: "History", tr: "Geçmiş" },
  timeline: { en: "Every call and note", tr: "Bütün aramalar ve notlar" },
  closerOf: { en: "Closer: {name}", tr: "Closer: {name}" },
  // Numbers
  numbersTitle: { en: "The team's numbers", tr: "Ekibin rakamları" },
  myNumbersTitle: { en: "My numbers", tr: "Rakamlarım" },
  periods: { today: { en: "Today", tr: "Bugün" }, week: { en: "Last 7 days", tr: "Son 7 gün" }, month: { en: "Last 30 days", tr: "Son 30 gün" } } satisfies Record<Period, Localized>,
  person: { en: "Person", tr: "Kişi" },
  calls: { en: "Calls", tr: "Arama" },
  reached: { en: "Reached", tr: "Ulaşılan" },
  callbacks: { en: "Call-backs", tr: "Tekrar arama" },
  interested: { en: "Handed over", tr: "Devredilen" },
  toInterest: { en: "Calls → interest", tr: "Arama → ilgi" },
  received: { en: "Received", tr: "Gelen" },
  meetings: { en: "Meetings", tr: "Görüşme" },
  won: { en: "Sales", tr: "Satış" },
  lost: { en: "Lost", tr: "Olmadı" },
  winRate: { en: "Handed → sale", tr: "Devir → satış" },
  callers: { en: "Cold callers", tr: "Cold callerlar" },
  closers: { en: "Closers", tr: "Closerlar" },
  totals: { en: "Team total", tr: "Ekip toplamı" },
  noRate: { en: "–", tr: "–" },
  // The team page
  teamTitle: { en: "The team", tr: "Ekip" },
  teamLede: {
    en: "Each person signs up on the site with their own e-mail and password first (sandylabs…/auth/sign-up). Then add them here by that e-mail and pick their role.",
    tr: "Her kişi önce siteye kendi e-postası ve şifresiyle kaydolur (…/auth/sign-up). Sonra burada o e-postayla ekleyip rolünü seçersin.",
  },
  email: { en: "Their e-mail", tr: "E-postası" },
  name: { en: "Name shown to the team", tr: "Ekipte görünecek adı" },
  role: { en: "Role", tr: "Rol" },
  add: { en: "Add to the team", tr: "Ekibe ekle" },
  added: { en: "Added.", tr: "Eklendi." },
  noAccount: {
    en: "No account with that e-mail yet: ask them to sign up on the site first, then add them again.",
    tr: "Bu e-postayla henüz hesap yok: önce siteye kaydolmasını iste, sonra tekrar ekle.",
  },
  active: { en: "On the team", tr: "Ekipte" },
  inactive: { en: "Taken off", tr: "Çıkarıldı" },
  takeOff: { en: "Take off the team", tr: "Ekipten çıkar" },
  takeBack: { en: "Take back", tr: "Geri al" },
  you: { en: "you", tr: "sen" },
  saved: { en: "Saved.", tr: "Kaydedildi." },
  failed: { en: "Not saved. Try again.", tr: "Kaydedilmedi. Yeniden dene." },
  offNote: {
    en: "Someone taken off can't sign in to the call list any more; their calls stay in the numbers.",
    tr: "Ekipten çıkarılan kişi arama listesine giremez; yaptığı aramalar rakamlarda kalır.",
  },
} as const;
