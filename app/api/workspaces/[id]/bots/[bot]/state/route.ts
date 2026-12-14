import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { businessBotIds } from "@/lib/bots/ids";
import { setBotRunning } from "@/lib/data/botRunning";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ run: z.boolean() });

/**
 * Puts a tried bot to work ({ run: true }: also resumes a paused one) or pauses it
 * ({ run: false }). Members only; working needs the plan to hold the bot. The bot engine's
 * answer sets the status. 30 an hour per user.
 */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; bot: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const { id, bot } = await params;
  const which = z.enum(businessBotIds).safeParse(bot);
  if (!which.success) return fail("invalid");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:bots:state", key: session.user.id, windowSeconds: hour, max: 30 }))) return tooMany(hour);
  const parsed = body.safeParse(await readJson(request, 1024));
  if (!parsed.success) return fail("invalid");
  const result = await setBotRunning(ctx, which.data, parsed.data.run);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ status: result.status }, { headers: { "cache-control": "no-store" } });
});
