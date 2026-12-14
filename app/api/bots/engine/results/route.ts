import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded } from "@/lib/account/guard";
import { engineConfigured } from "@/lib/bots/engine";
import { verifyEngineToken } from "@/lib/bots/engineToken";
import { resultSchemaFor } from "@/lib/bots/documents/result";
import { isBusinessBotId } from "@/lib/bots/ids";
import type { Json } from "@/lib/db/types";
import { fail, readJson } from "@/lib/data/http";
import { createAdminClient } from "@/lib/supabase/admin";

const body = z.object({
  document_id: z.uuid(),
  status: z.enum(["reading", "read", "failed"]),
  result: z.unknown().optional(),
  note: z.string().max(500).optional(),
});

/**
 * The bot engine's answer for one document (server to server; no visitor ever calls this).
 * Accepted only with a token signed with BOT_ENGINE_SECRET for action "result" whose claims
 * name this very document, its workspace, bot and install. A read document's result must fit
 * its bot's shape (an invoice's, or a file's: lib/bots/documents/result.ts), or it is refused.
 */
export const POST = guarded(async (request: NextRequest) => {
  if (!engineConfigured()) return fail("not_configured");
  const admin = createAdminClient();
  if (!admin) return fail("not_configured");
  const auth = request.headers.get("authorization") ?? "";
  const claims = auth.startsWith("Bearer ") ? verifyEngineToken(auth.slice(7), process.env.BOT_ENGINE_SECRET ?? "") : null;
  if (!claims || claims.act !== "result") return fail("forbidden");
  // A bot's output (a table, drafts) can be larger than an ordinary request: up to 1 MB.
  const parsed = body.safeParse(await readJson(request, 1024 * 1024));
  if (!parsed.success || parsed.data.document_id !== claims.doc) return fail("invalid");

  const { data: doc } = await admin
    .from("bot_documents")
    .select("id, workspace_id, bot, install_id")
    .eq("id", parsed.data.document_id)
    .maybeSingle();
  if (!doc || doc.workspace_id !== claims.ws || doc.bot !== claims.bot || doc.install_id !== claims.install) return fail("forbidden");

  if (!isBusinessBotId(doc.bot)) return fail("invalid");
  let result: Json | null = null;
  if (parsed.data.status === "read") {
    const r = resultSchemaFor(doc.bot).safeParse(parsed.data.result);
    if (!r.success) return fail("invalid");
    result = r.data as Json;
  }
  const { data, error } = await admin.rpc("mark_bot_document", {
    p_document: doc.id,
    p_status: parsed.data.status,
    p_result: result,
    p_note: parsed.data.note ?? null,
  });
  if (error) return fail("generic");
  return NextResponse.json({ recorded: data === true });
});
