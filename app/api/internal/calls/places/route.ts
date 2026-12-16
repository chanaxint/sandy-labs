import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { fetchPlaces } from "@/lib/internal/calls/engine";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Details fetched live for places that are the member's (a closer's handed places, one place's
 * page; docs/call-list.md). The engine fetches only the ones this person may see, each counted
 * against the month. Never cached. Team members only.
 */
const body = z.object({ ids: z.array(z.string().regex(/^[A-Za-z0-9_-]{10,400}$/)).min(1).max(100) });

export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const staff = await staffContext();
  if (!staff) return fail("not_member");
  const parsed = body.safeParse(await readJson(request, 48 * 1024));
  if (!parsed.success) return fail("invalid");
  if (!(await withinLimits({ bucket: "api:internal:calls:places", key: staff.user.id, windowSeconds: hour, max: 60 }))) return tooMany(hour);
  const result = await fetchPlaces(staff.user.id, parsed.data.ids);
  if (!result.ok) return fail(result.error === "not_configured" ? "engine_closed" : result.error === "forbidden" ? "forbidden" : "engine_down");
  return NextResponse.json(result.places, { headers: { "cache-control": "no-store" } });
});
