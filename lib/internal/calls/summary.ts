import type { CallLogRow } from "@/lib/db/types";

/**
 * The weekly sales log (docs/call-list.md): per week (Monday to Sunday, Istanbul time) the
 * calls made, the ones reached (anything but no answer or busy), meetings set, customers won,
 * and the five most common reasons for a "no".
 */
export type Week = {
  start: string; // the Monday, YYYY-MM-DD
  calls: number;
  reached: number;
  meetings: number;
  customers: number;
  reasons: { reason: string; count: number }[];
};

const tz = "Europe/Istanbul";

/** The Istanbul date of an instant, as YYYY-MM-DD. */
export function istanbulDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** The Monday of the week holding this date (YYYY-MM-DD in, YYYY-MM-DD out). */
export function mondayOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

/** Reasons the same up to case and spacing are counted together, under their first spelling. */
function reasonKey(r: string): string {
  return r.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
}

export function weeks(logs: Pick<CallLogRow, "called_at" | "outcome" | "no_reason">[]): Week[] {
  const by = new Map<string, Week & { names: Map<string, { reason: string; count: number }> }>();
  for (const log of logs) {
    const start = mondayOf(istanbulDay(log.called_at));
    let w = by.get(start);
    if (!w) {
      w = { start, calls: 0, reached: 0, meetings: 0, customers: 0, reasons: [], names: new Map() };
      by.set(start, w);
    }
    w.calls += 1;
    if (log.outcome !== "no_answer" && log.outcome !== "busy") w.reached += 1;
    if (log.outcome === "meeting_set") w.meetings += 1;
    if (log.outcome === "customer") w.customers += 1;
    if (log.outcome === "no" && log.no_reason?.trim()) {
      const key = reasonKey(log.no_reason);
      const held = w.names.get(key);
      if (held) held.count += 1;
      else w.names.set(key, { reason: log.no_reason.trim().replace(/\s+/g, " "), count: 1 });
    }
  }
  return [...by.values()]
    .sort((a, b) => (a.start < b.start ? 1 : -1))
    .map(({ names, ...w }) => ({
      ...w,
      reasons: [...names.values()].sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason, "tr")).slice(0, 5),
    }));
}

/** The call log as CSV for Turkish Excel (semicolons, BOM added by the caller). */
export function logCsv(
  logs: (Pick<CallLogRow, "called_at" | "place_id" | "outcome" | "no_reason" | "next_step" | "notes"> & Partial<Pick<CallLogRow, "talk_seconds" | "created_by">>)[],
  provinceOf: (placeId: string) => string,
  nameOf: (userId: string | null | undefined) => string = () => "",
): string {
  const cell = (v: string | null | undefined) => {
    const s = (v ?? "").replace(/\r?\n/g, " ");
    // Cells that a spreadsheet would read as a formula start with a quote.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[;"]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const head = ["date", "place_id", "province", "outcome", "no_reason", "next_step", "notes", "talk_minutes", "by"].join(";");
  const minutes = (s: number | null | undefined) => (s === null || s === undefined ? "" : String(Math.round((s / 60) * 10) / 10).replace(".", ","));
  const lines = logs.map((l) =>
    [istanbulDay(l.called_at), l.place_id, provinceOf(l.place_id), l.outcome, l.no_reason, l.next_step, l.notes, minutes(l.talk_seconds), nameOf(l.created_by)].map(cell).join(";"),
  );
  return [head, ...lines].join("\r\n");
}

/** The instant `n` weeks ago (ISO), where the summary starts. */
export function weeksAgo(n: number, now = Date.now()): string {
  return new Date(now - n * 7 * 24 * 3600 * 1000).toISOString();
}
