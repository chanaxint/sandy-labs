import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** A discovery note after a meeting was set (the owner's own words, kept with the place ID). Staff only. */
const field = z.string().trim().max(1000).optional();
const body = z.object({
  place_id: z.string().regex(/^[A-Za-z0-9_-]{10,400}$/),
  last_problem: field,
  current_solution: field,
  its_cost: field,
  last_stockout: field,
  how_orders_are_calculated: field,
  accounting_software: z.string().trim().max(200).optional(),
  can_export_excel: z.enum(["yes", "no", "unknown"]).optional(),
});

export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const staff = await staffContext();
  if (!staff) return fail("not_member");
  const parsed = body.safeParse(await readJson(request, 16 * 1024));
  if (!parsed.success) return fail("invalid");
  if (!(await withinLimits({ bucket: "api:internal:calls:note", key: staff.user.id, windowSeconds: hour, max: 200 }))) return tooMany(hour);
  const b = parsed.data;
  const row = {
    place_id: b.place_id,
    last_problem: b.last_problem || null,
    current_solution: b.current_solution || null,
    its_cost: b.its_cost || null,
    last_stockout: b.last_stockout || null,
    how_orders_are_calculated: b.how_orders_are_calculated || null,
    accounting_software: b.accounting_software || null,
    can_export_excel: b.can_export_excel ?? null,
  };
  const { error } = await staff.supabase.from("call_discovery_notes").insert(row);
  if (error) return fail("invalid");
  return NextResponse.json({ saved: true });
});
