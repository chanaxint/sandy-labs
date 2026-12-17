import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { pauseWithoutAccess, pushLimits } from "@/lib/data/botRunning";
import { cleanBots, offerFor } from "@/lib/internal/customers";
import { staffContext, type StaffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Bots paid by hand (migration 0014; docs/billing-iyzico.md "Paid by hand"), for the call
 * team's manager: POST opens a brand's bots until a day, DELETE ends them now. The database
 * checks the manager again and never touches a subscription paid through iyzico.
 */
const grant = z.object({
  workspace_id: z.uuid(),
  bots: z.array(z.string().max(20)).min(1).max(13),
  until: z.iso.date(),
  note: z.string().trim().max(100).optional(),
});
const end = z.object({ workspace_id: z.uuid() });

async function manager(request: NextRequest): Promise<{ staff: StaffContext } | { error: Response }> {
  if (!isSupabaseConfigured()) return { error: fail("not_configured") };
  if (!sameOrigin(request)) return { error: fail("forbidden") };
  const staff = await staffContext();
  if (!staff || staff.role !== "manager") return { error: fail("not_member") };
  if (!(await withinLimits({ bucket: "api:internal:customers", key: staff.user.id, windowSeconds: hour, max: 120 }))) return { error: tooMany(hour) };
  return { staff };
}

export const POST = guarded(async (request: NextRequest) => {
  const got = await manager(request);
  if ("error" in got) return got.error;
  const parsed = grant.safeParse(await readJson(request, 4 * 1024));
  if (!parsed.success) return fail("invalid");
  const bots = cleanBots(parsed.data.bots);
  if (!bots.length || bots.length !== new Set(parsed.data.bots).size) return fail("invalid");
  const { data, error } = await got.staff.supabase.rpc("grant_bot_access", {
    p_workspace: parsed.data.workspace_id,
    p_offer: offerFor(bots),
    p_bots: bots,
    p_until: parsed.data.until,
    p_note: parsed.data.note || null,
  });
  if (error) {
    if (error.code === "55000") return NextResponse.json({ error: "iyzico" }, { status: 409 });
    if (error.code === "22023" || error.code === "P0002") return fail("invalid");
    if (error.code === "42501") return fail("not_member");
    return fail("generic");
  }
  // The engine hears the new limits now, and stops any bot left out of the new set.
  await pauseWithoutAccess(parsed.data.workspace_id);
  await pushLimits(parsed.data.workspace_id);
  return NextResponse.json({ saved: true, until: data?.current_period_end ?? null, offer: data?.offer ?? null });
});

export const DELETE = guarded(async (request: NextRequest) => {
  const got = await manager(request);
  if ("error" in got) return got.error;
  const parsed = end.safeParse(await readJson(request, 1024));
  if (!parsed.success) return fail("invalid");
  const { data, error } = await got.staff.supabase.rpc("end_bot_access", { p_workspace: parsed.data.workspace_id });
  if (error) return fail(error.code === "42501" ? "not_member" : "generic");
  // Its bots stop at the engine now, not at the night's sweep.
  if (data) await pauseWithoutAccess(parsed.data.workspace_id);
  return NextResponse.json({ ended: Boolean(data) });
});
