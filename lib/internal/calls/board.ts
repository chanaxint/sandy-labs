import type { CallRole } from "@/lib/db/types";

/**
 * The call team's leaderboard (migration 0013, `call_leaderboard`): every active member's
 * counts since the start of today or of this week (Monday, Istanbul time), most calls first.
 * Shown beside every call-team page (components/internal/InternalShell.tsx).
 */
export type BoardPeriod = "today" | "week";
export type BoardRow = {
  user_id: string;
  display_name: string;
  role: CallRole;
  calls: number;
  reached: number;
  interested: number;
  meetings: number;
  won: number;
  talk_seconds: number;
};
export type Board = { period: BoardPeriod; rows: BoardRow[]; at: string };

/** Today (Istanbul) as YYYY-MM-DD, and the Monday of this week. */
export function boardFrom(period: BoardPeriod, now = new Date()): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (period === "today") return today;
  const d = new Date(`${today}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}
