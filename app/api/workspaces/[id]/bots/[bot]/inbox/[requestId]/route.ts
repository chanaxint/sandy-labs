import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { markAssistantRequest } from "@/lib/data/botInbox";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ status: z.enum(["new", "done"]) });

/** Marks one of the assistant's requests done, or back to new. Members only. 240 an hour per user. */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; bot: string; requestId: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const { id, bot, requestId } = await params;
  if (bot !== "assistant" || !/^\d{1,12}$/.test(requestId) || Number(requestId) < 1) return fail("invalid");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:bots:inbox:mark", key: session.user.id, windowSeconds: hour, max: 240 }))) return tooMany(hour);
  const parsed = body.safeParse(await readJson(request, 512));
  if (!parsed.success) return fail("invalid");
  const result = await markAssistantRequest(ctx, Number(requestId), parsed.data.status);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ status: parsed.data.status }, { headers: { "cache-control": "no-store" } });
});
