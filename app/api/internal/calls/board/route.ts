import { NextResponse, type NextRequest } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { fail } from "@/lib/data/http";
import { loadBoard } from "@/lib/internal/calls/boardServer";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** The leaderboard, refreshed by the page every minute and after each saved call. Team members only. */
export const GET = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const staff = await staffContext();
  if (!staff) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:internal:calls:board", key: staff.user.id, windowSeconds: hour, max: 600 }))) return tooMany(hour);
  const period = request.nextUrl.searchParams.get("period") === "week" ? "week" : "today";
  return NextResponse.json(await loadBoard(staff, period), { headers: { "cache-control": "no-store" } });
});
