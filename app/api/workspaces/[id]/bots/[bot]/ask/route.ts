import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { askKnowledgeBot } from "@/lib/data/botKnowledge";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, readJson } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ question: z.string().trim().min(3).max(1000), lang: z.enum(["en", "tr"]).default("tr") });

/**
 * A question to the knowledge assistant (`{ question, lang }`), answered by the bot engine from
 * the brand's documents. Members only. 120 an hour per user.
 */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; bot: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const { id, bot } = await params;
  if (bot !== "knowledge") return fail("invalid");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:bots:ask", key: session.user.id, windowSeconds: hour, max: 120 }))) return tooMany(hour);
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail("invalid");
  const result = await askKnowledgeBot(ctx, parsed.data.question, parsed.data.lang);
  if (!result.ok) return fail(result.error);
  return NextResponse.json(result.answer, { headers: { "cache-control": "no-store" } });
});
