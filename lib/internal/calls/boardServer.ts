import "server-only";
import { boardFrom, type Board, type BoardPeriod } from "./board";
import type { StaffContext } from "./staff";

/** The leaderboard read through the member's own client (the function checks they're on the team). */
export async function loadBoard(staff: StaffContext, period: BoardPeriod = "today"): Promise<Board> {
  const { data } = await staff.supabase.rpc("call_leaderboard", { p_from: boardFrom(period) });
  return { period, rows: data ?? [], at: new Date().toISOString() };
}
