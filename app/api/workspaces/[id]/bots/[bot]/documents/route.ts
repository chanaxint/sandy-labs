import { NextResponse, type NextRequest } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { addDocument, listDocuments, maxDocumentBytes } from "@/lib/data/botDocuments";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Bots that take documents from the workspace (the invoices desk first). */
const takesDocuments = new Set(["invoices"]);

/**
 * Uploads one document (multipart `file`) for a bot: stored in the workspace's private
 * folder, the same file twice caught, handed to the bot engine when it is ready.
 * 300 an hour per workspace (a month's invoices in one go).
 */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; bot: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const { id, bot } = await params;
  if (!takesDocuments.has(bot)) return fail("invalid");
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > maxDocumentBytes + 64 * 1024) return fail("too_large");
  if (!(await sessionContext())) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:bot-docs:workspace", key: ctx.workspaceId, windowSeconds: hour, max: 300 }))) return tooMany(hour);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("invalid");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail("invalid");
  const result = await addDocument(ctx, "invoices", file);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ document: result.document }, { status: result.document.duplicate ? 200 : 201 });
});

/** The bot's documents (the desk polls this while some are being read). Members only. */
export const GET = guarded(async (_request: NextRequest, { params }: { params: Promise<{ id: string; bot: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const { id, bot } = await params;
  if (!takesDocuments.has(bot)) return fail("invalid");
  if (!(await sessionContext())) return fail("signed_out");
  const ctx = await memberContext(id);
  if (!ctx) return fail("not_member");
  const documents = await listDocuments(ctx, "invoices");
  return NextResponse.json({ documents }, { headers: { "cache-control": "no-store" } });
});
