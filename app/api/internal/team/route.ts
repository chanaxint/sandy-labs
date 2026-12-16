import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { staffContext, type StaffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * The call team, for the manager (migration 0011; docs/call-list.md "The team"): add someone who
 * has signed up on the site by their e-mail, change a member's role or name, take them off or
 * back. The database checks the manager again; a manager can't take themselves off.
 */
const role = z.enum(["manager", "caller", "closer"]);
const add = z.object({
  email: z.email().max(320),
  role,
  name: z.string().trim().min(1).max(80).optional(),
});
const change = z.object({
  user_id: z.uuid(),
  role: role.optional(),
  name: z.string().trim().min(1).max(80).optional(),
  active: z.boolean().optional(),
});

async function manager(request: NextRequest): Promise<{ staff: StaffContext } | { error: Response }> {
  if (!isSupabaseConfigured()) return { error: fail("not_configured") };
  if (!sameOrigin(request)) return { error: fail("forbidden") };
  const staff = await staffContext();
  if (!staff || staff.role !== "manager") return { error: fail("not_member") };
  if (!(await withinLimits({ bucket: "api:internal:team", key: staff.user.id, windowSeconds: hour, max: 120 }))) return { error: tooMany(hour) };
  return { staff };
}

export const POST = guarded(async (request: NextRequest) => {
  const got = await manager(request);
  if ("error" in got) return got.error;
  const parsed = add.safeParse(await readJson(request, 4 * 1024));
  if (!parsed.success) return fail("invalid");
  const { data, error } = await got.staff.supabase.rpc("add_call_member", { p_email: parsed.data.email, p_role: parsed.data.role, p_name: parsed.data.name ?? null });
  if (error) return fail("invalid");
  return NextResponse.json({ result: data });
});

export const PATCH = guarded(async (request: NextRequest) => {
  const got = await manager(request);
  if ("error" in got) return got.error;
  const parsed = change.safeParse(await readJson(request, 4 * 1024));
  if (!parsed.success) return fail("invalid");
  const b = parsed.data;
  const { error } = await got.staff.supabase.rpc("set_call_member", { p_user: b.user_id, p_role: b.role ?? null, p_name: b.name ?? null, p_active: b.active ?? null });
  if (error) return fail(error.code === "22023" ? "invalid" : "generic");
  return NextResponse.json({ saved: true });
});
