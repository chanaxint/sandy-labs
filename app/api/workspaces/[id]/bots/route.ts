import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { sessionContext, workspaceIdSchema } from "@/lib/data/context";
import { botSetupsSchema, listBotInstalls, saveBotSetups } from "@/lib/data/bots";
import { memberContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Room for every bot's setup at once (each answers object is capped at 64 KB in the database). */
const maxBytes = 384 * 1024;

/**
 * Saves bot setups (from /bots/setup) into this workspace: each bot's answers checked with
 * the form's own rules, saved as a new revision, then sent to the bot engine if it is
 * connected. Members only. 30 saves an hour per user.
 */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const { id } = await params;
  if (!workspaceIdSchema.safeParse(id).success) return fail("not_member");
  const parsed = botSetupsSchema.safeParse(await readJson(request, maxBytes));
  if (!parsed.success) return fail("invalid");
  if (!(await withinLimits({ bucket: "api:bots:user", key: session.user.id, windowSeconds: hour, max: 30 }))) return tooMany(hour);
  const result = await saveBotSetups(id, parsed.data);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ bots: result.bots }, { status: 200 });
});

/** The workspace's bots with their answers (to edit a setup). Members only. */
export const GET = guarded(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!(await sessionContext())) return fail("signed_out");
  const ctx = await memberContext((await params).id);
  if (!ctx) return fail("not_member");
  const bots = await listBotInstalls(ctx);
  return NextResponse.json(
    { bots: bots.map((b) => ({ bot: b.bot, status: b.status, answers: b.answers })) },
    { headers: { "cache-control": "no-store" } },
  );
});
