import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { takesFiles } from "@/lib/bots/documents/files";
import { isBusinessBotId } from "@/lib/bots/ids";
import { deleteDocument } from "@/lib/data/botDocuments";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Removes one of the bot's documents (the file and its row). 300 an hour per user. */
export const DELETE = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; bot: string; docId: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const { id, bot, docId } = await params;
  if (!isBusinessBotId(bot) || !takesFiles(bot) || !z.uuid().safeParse(docId).success) return fail("invalid");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:bot-docs:delete", key: session.user.id, windowSeconds: hour, max: 300 }))) return tooMany(hour);
  const result = await deleteDocument(ctx, bot, docId);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ ok: true });
});
