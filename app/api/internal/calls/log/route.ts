import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { staffContext } from "@/lib/internal/calls/staff";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * One call's outcome (record_call, migrations 0009 and 0011: the log and the place's status
 * together, with who made it). The database decides what each role may record and which places
 * are theirs; "don't call again" is for good. Team members only.
 */
const body = z
  .object({
    place_id: z.string().regex(/^[A-Za-z0-9_-]{10,400}$/),
    outcome: z.enum(["no_answer", "busy", "meeting_set", "no", "do_not_call", "customer", "interested", "callback", "lost"]),
    no_reason: z.string().trim().max(200).optional(),
    next_step: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(2000).optional(),
    closer_id: z.uuid().optional(),
    when: z.iso.datetime({ offset: true }).optional(),
    /** minutes talked (0012): needed for every call someone answered */
    talk_minutes: z.number().min(0).max(240).optional(),
  })
  .refine((b) => !["no", "lost"].includes(b.outcome) || (b.no_reason ?? "").length >= 2, { path: ["no_reason"] })
  .refine((b) => b.outcome !== "interested" || Boolean(b.closer_id), { path: ["closer_id"] })
  .refine((b) => !["callback", "meeting_set"].includes(b.outcome) || Boolean(b.when), { path: ["when"] })
  .refine((b) => ["no_answer", "busy"].includes(b.outcome) || b.talk_minutes !== undefined, { path: ["talk_minutes"] });

export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const staff = await staffContext();
  if (!staff) return fail("not_member");
  const parsed = body.safeParse(await readJson(request, 8 * 1024));
  if (!parsed.success) return fail("invalid");
  if (!(await withinLimits({ bucket: "api:internal:calls:log", key: staff.user.id, windowSeconds: hour, max: 600 }))) return tooMany(hour);
  const b = parsed.data;
  const { data, error } = await staff.supabase.rpc("record_call", {
    p_place: b.place_id,
    p_outcome: b.outcome,
    p_no_reason: b.no_reason || null,
    p_next_step: b.next_step || null,
    p_notes: b.notes || null,
    p_closer: b.closer_id ?? null,
    p_when: b.when ?? null,
    p_talk_seconds: b.talk_minutes === undefined ? null : Math.round(b.talk_minutes * 60),
  });
  if (error) return fail(error.code === "42501" ? "forbidden" : "invalid");
  return NextResponse.json({ status: data });
});
