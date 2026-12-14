import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { fetchToday } from "@/lib/internal/calls/engine";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Today's call list with each place's details fetched live by the engine (docs/call-list.md).
 * Staff only (anyone else: not found). `again: true` only after the page asked, when the list
 * was opened already today. Never cached: Google's details are for this answer only.
 */
const body = z.object({ again: z.boolean().optional() });

export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const staff = await staffContext();
  if (!staff) return fail("not_member");
  const parsed = body.safeParse(await readJson(request, 1024));
  if (!parsed.success) return fail("invalid");
  if (!(await withinLimits({ bucket: "api:internal:calls:today", key: staff.user.id, windowSeconds: hour, max: 20 }))) return tooMany(hour);
  const result = await fetchToday(Boolean(parsed.data.again));
  if (!result.ok) return fail(result.error === "not_configured" ? "engine_closed" : "engine_down");
  return NextResponse.json(result.today, { headers: { "cache-control": "no-store" } });
});
