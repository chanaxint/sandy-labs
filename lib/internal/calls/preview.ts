import { weeks } from "./summary";
import type { Today } from "./today";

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
    status: i === 4 ? "called" : "new",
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
  pipeline: { new: 2140, called: 96, meeting: 7, customer: 2, closed: 31, no_phone: 58, refused: 4 },
  usage: { month: "2026-12", details_count: 412 },
  searchesDone: 214,
};
