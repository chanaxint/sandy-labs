import type { PlaceHistory } from "./history";
import { weeks } from "./summary";
import type { Places, Today } from "./today";

/** Made-up places for the Studio preview (app/studio/calls): no real business, no real number. */
const names = ["Örnek Gıda Toptan", "Deneme Hırdavat", "Model Ambalaj Toptan", "Örnek Temizlik Malzemeleri", "Deneme Kırtasiye Toptan"];

export const previewToday: Today = {
  day: "2026-12-14",
  ready: true,
  reason: null,
  quota: { used: 412, cap: 950, stopped: false },
  skipped: { closed: 2, no_phone: 1 },
  fetches: 1,
  rows: names.map((name, i) => ({
    place_id: `preview_place_${i}`,
    province: ["Konya", "İzmir", "Bursa", "Kayseri", "Adana"][i],
    category: ["gıda toptancısı", "hırdavat toptancısı", "ambalaj toptancısı", "temizlik malzemesi toptancısı", "kırtasiye toptancısı"][i],
    status: i === 4 ? "called" : i === 0 ? "callback" : "new",
    name: i === 4 ? null : name,
    phone: i === 4 ? null : `0000 000 00 0${i}`,
    website: i % 2 === 0 && i !== 4 ? `https://ornek${i}.example` : null,
    address: i === 4 ? null : `Örnek Sanayi Sitesi No:${i + 1}, ${["Karatay/Konya", "Bornova/İzmir", "Osmangazi/Bursa", "Melikgazi/Kayseri", ""][i]}`,
    area: ["Konya", "İzmir", "Bursa", "Kayseri", null][i],
  })),
};

const at = (day: string) => `${day}T09:00:00Z`;
export const previewSummary = {
  weeks: weeks([
    ...Array.from({ length: 31 }, (_, i) => ({
      called_at: at(i < 18 ? "2026-12-14" : "2026-12-09"),
      outcome: (["no_answer", "busy", "no", "no", "meeting_set", "no", "customer"] as const)[i % 7],
      no_reason: ["Zaten bir programı var", "İhtiyacı yok", "Fiyat yüksek"][i % 3],
    })),
  ]),
  pipeline: { new: 2140, called: 96, callback: 14, interested: 9, meeting: 7, customer: 2, lost: 3, closed: 31, no_phone: 58, refused: 4 },
  usage: { month: "2026-12", details_count: 412 },
  searchesDone: 214,
};

/** A made-up team (no real person). */
const ids = {
  owner: "00000000-0000-4000-a000-000000000001",
  ayse: "00000000-0000-4000-a000-000000000002",
  mert: "00000000-0000-4000-a000-000000000003",
  selin: "00000000-0000-4000-a000-000000000004",
  deniz: "00000000-0000-4000-a000-000000000005",
};
export const previewTeam = [
  { user_id: ids.owner, display_name: "Yönetici", role: "manager" as const, active: true },
  { user_id: ids.ayse, display_name: "Ayşe", role: "caller" as const, active: true },
  { user_id: ids.mert, display_name: "Mert", role: "caller" as const, active: true },
  { user_id: ids.selin, display_name: "Selin", role: "caller" as const, active: true },
  { user_id: ids.deniz, display_name: "Deniz", role: "closer" as const, active: true },
];
export const previewMe = ids.owner;
export const previewClosers = [{ user_id: ids.deniz, display_name: "Deniz" }];
export const previewNames = Object.fromEntries(previewTeam.map((m) => [m.user_id, { name: m.display_name, role: m.role }]));
export const previewMembers = previewTeam.map((m, i) => ({ ...m, email: ["sahip", "ayse", "mert", "selin", "deniz"][i] + "@ornek.example" }));

const nowIso = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const callers = [ids.ayse, ids.mert, ids.selin];
const pattern = ["no_answer", "busy", "no", "no_answer", "callback", "no", "interested", "busy", "no"] as const;
export const previewLogs = [
  ...Array.from({ length: 96 }, (_, i) => ({
    called_at: nowIso(i * 37 + (i % 3) * 5),
    outcome: pattern[(i * (i % 3 === 0 ? 1 : 2)) % pattern.length],
    created_by: callers[i % 3],
    closer_id: null as string | null,
    talk_seconds: ["no_answer", "busy"].includes(pattern[(i * (i % 3 === 0 ? 1 : 2)) % pattern.length]) ? null : 45 + ((i * 53) % 400),
  })).map((l) => (l.outcome === "interested" ? { ...l, closer_id: ids.deniz } : l)),
  ...(["meeting_set", "no_answer", "customer", "meeting_set", "lost"] as const).map((outcome, i) => ({ called_at: nowIso(30 + i * 400), outcome, created_by: ids.deniz, closer_id: null, talk_seconds: outcome === "no_answer" ? null : 300 + i * 120 })),
];

export const previewQueue: PlaceHistory[] = [0, 1].map((i) => ({
  lead: {
    place_id: `preview_place_${i}`,
    province: ["Konya", "İzmir"][i],
    category: ["gıda toptancısı", "hırdavat toptancısı"][i],
    status: i === 0 ? "meeting" : "interested",
    owner_id: ids.ayse,
    closer_id: ids.deniz,
    callback_at: i === 0 ? new Date(Date.now() + 26 * 3600_000).toISOString() : null,
    handed_at: nowIso(60 * (i + 2)),
  },
  logs: [
    { id: i * 10 + 1, called_at: nowIso(60 * 24 * 2), outcome: "no_answer", no_reason: null, next_step: null, notes: null, created_by: ids.ayse, role: "caller", closer_id: null, callback_at: null, talk_seconds: null },
    {
      id: i * 10 + 2,
      called_at: nowIso(60 * (i + 2)),
      outcome: "interested",
      no_reason: null,
      next_step: null,
      notes: ["Siparişleri Excel'de elle hesaplıyor, geçen ay un bitmiş.", "Patronla konuşmak istiyor, öğleden sonra uygun."][i],
      created_by: ids.ayse,
      role: "caller",
      closer_id: ids.deniz,
      callback_at: null,
      talk_seconds: [260, 140][i],
    },
    ...(i === 0
      ? [{ id: 3, called_at: nowIso(45), outcome: "meeting_set" as const, no_reason: null, next_step: "Yarın 10:00 demo", notes: null, created_by: ids.deniz, role: "closer" as const, closer_id: null, callback_at: new Date(Date.now() + 26 * 3600_000).toISOString(), talk_seconds: 540 }]
      : []),
  ],
  notes: [],
}));

export const previewPlaces: Places = {
  rows: previewToday.rows.slice(0, 2).map((r) => ({ ...r, status: r.place_id === "preview_place_0" ? "meeting" : "interested" })),
  quota: { used: 414, cap: 8000, stopped: false },
  refused: 0,
};

/** The leaderboard with made-up numbers (most calls first, as `call_leaderboard` gives it). */
export const previewIds = ids;
export function previewBoard(period: "today" | "week" = "today"): import("./board").Board {
  const k = period === "week" ? 4.6 : 1;
  const rows = [
    { id: ids.mert, calls: 31, reached: 19, interested: 4, meetings: 0, won: 0, talk: 3480 },
    { id: ids.ayse, calls: 27, reached: 15, interested: 3, meetings: 0, won: 0, talk: 2940 },
    { id: ids.selin, calls: 18, reached: 11, interested: 2, meetings: 0, won: 0, talk: 1860 },
    { id: ids.deniz, calls: 9, reached: 7, interested: 0, meetings: 3, won: 1, talk: 4200 },
    { id: ids.owner, calls: 0, reached: 0, interested: 0, meetings: 0, won: 0, talk: 0 },
  ];
  return {
    period,
    at: "2026-12-16T09:00:00.000Z",
    rows: rows.map((r) => {
      const m = previewTeam.find((t) => t.user_id === r.id)!;
      const n = (v: number) => Math.round(v * k);
      return { user_id: r.id, display_name: m.display_name, role: m.role, calls: n(r.calls), reached: n(r.reached), interested: n(r.interested), meetings: n(r.meetings), won: n(r.won), talk_seconds: n(r.talk) };
    }),
  };
}

/** Made-up brands for the Customers page (dates relative to now, so they never go stale). */
export function previewBrands(now = Date.now()): import("../customers").BrandAccess[] {
  const at = (days: number) => new Date(now + days * 86_400_000).toISOString();
  const base = { sector: null, note: null, offer: null, provider: null, trial_ends_at: null, current_period_end: null };
  return [
    { ...base, workspace_id: "10000000-0000-4000-a000-000000000001", brand_name: "Ekin Gıda", sector: "Gıda toptancısı", created_at: at(-12), owner_email: "ekin@example.test", status: "active", provider: "manual", offer: "bots-money", bots: ["invoices", "collections", "quotes", "reports", "orders"], current_period_end: at(24), note: "Fatura 2026-014 · 1.610 TL", installs: ["collections", "invoices"] },
    { ...base, workspace_id: "10000000-0000-4000-a000-000000000002", brand_name: "Atölye Mavi", sector: "Mobilya", created_at: at(-4), owner_email: "mavi@example.test", status: "trialing", offer: "bots-people", bots: ["assistant", "knowledge"], trial_ends_at: at(3), installs: ["assistant"] },
    { ...base, workspace_id: "10000000-0000-4000-a000-000000000003", brand_name: "Konak Diş", sector: "Diş kliniği", created_at: at(-20), owner_email: "konak@example.test", status: "trialing", offer: "bots-people", bots: ["assistant", "knowledge"], trial_ends_at: at(-6), installs: ["assistant"] },
    { ...base, workspace_id: "10000000-0000-4000-a000-000000000004", brand_name: null, created_at: at(-1), owner_email: "yeni@example.test", status: null, bots: null, installs: [] },
  ];
}
