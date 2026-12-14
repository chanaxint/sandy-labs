import { NextResponse, type NextRequest } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { readAssistantInbox } from "@/lib/data/botInbox";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * The customer assistant's inbox (`?show=new|all&before=<id>`), read from the bot engine.
 * Members only. 240 an hour per user.
 */
export const GET = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; bot: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const { id, bot } = await params;
  if (bot !== "assistant") return fail("invalid");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:bots:inbox", key: session.user.id, windowSeconds: hour, max: 240 }))) return tooMany(hour);
  const q = request.nextUrl.searchParams;
  const show = q.get("show") === "all" ? "all" : "new";
  const raw = q.get("before");
  const before = raw && /^\d{1,12}$/.test(raw) && Number(raw) > 0 ? Number(raw) : null;
  const result = await readAssistantInbox(ctx, show, before);
  if (!result.ok) return fail(result.error);
  return NextResponse.json(result.inbox, { headers: { "cache-control": "no-store" } });
});
