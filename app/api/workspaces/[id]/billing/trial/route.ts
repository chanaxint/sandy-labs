import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { startTrial } from "@/lib/data/billing";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ offer: z.string().max(40) });

/** Starts the 7-day free trial of a bot package for the brand (no card). 10 an hour per user. */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext((await params).id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:billing:trial", key: session.user.id, windowSeconds: hour, max: 10 }))) return tooMany(hour);
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail("invalid");
  const result = await startTrial(ctx, parsed.data.offer);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ subscription: { status: result.subscription.status, trial_ends_at: result.subscription.trial_ends_at } }, { status: 201 });
});
