import "server-only";
import { createHash } from "node:crypto";
import type { ActionError } from "@/lib/account/copy";
import type { BusinessBotId } from "@/lib/bots/ids";
import { engineConfigured, sendDocument } from "@/lib/bots/engine";
import { invoiceFileType } from "@/lib/bots/invoices/files";
import { invoicesCsv, readInvoiceResult } from "@/lib/bots/invoices/result";
import type { BotDocumentRow, BotDocumentStatus, BotInstallRow } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MemberContext } from "./context";
import { bucket, safeFileName } from "./files";

/**
 * Documents handed to a bot (db/migrations/0005): the invoices desk first. The file goes to
 * the workspace's private folder `<workspace>/bots/<bot>/` with the admin client, only after
 * the caller's membership check; add_bot_document records it (and checks membership again),
 * catching the same file twice by its SHA-256. Then it goes to the bot engine when the engine
 * is connected and has taken the bot's settings; until then it waits, said plainly.
 */

/** 8 MB a file: under the hosting proxy's request-body limit, like brand files. */
export const maxDocumentBytes = 8 * 1024 * 1024;

/** A few bytes the file must start with, so a renamed file of another kind is refused. */
function looksLike(type: string, head: Uint8Array): boolean {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(head.slice(0, 64)).replace(/^﻿/, "").trimStart();
  if (type === "application/pdf") return text.startsWith("%PDF-");
  if (type === "image/jpeg") return head[0] === 0xff && head[1] === 0xd8;
  if (type === "image/png") return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  if (type === "image/webp") return text.startsWith("RIFF") && new TextDecoder().decode(head.slice(8, 12)) === "WEBP";
  if (type === "image/heic") return new TextDecoder().decode(head.slice(4, 8)) === "ftyp";
  if (type === "application/xml" || type === "text/xml") return text.startsWith("<");
  return false;
}

export type DocumentView = Pick<BotDocumentRow, "id" | "file_name" | "status" | "note" | "created_at" | "bytes" | "result">;

export async function listDocuments(ctx: MemberContext, bot: BusinessBotId): Promise<DocumentView[]> {
  const { data, error } = await ctx.supabase
    .from("bot_documents")
    .select("id, file_name, status, note, created_at, bytes, result")
    .eq("workspace_id", ctx.workspaceId)
    .eq("bot", bot)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error("Could not read documents");
  return (data ?? []) as DocumentView[];
}

export async function getInstall(ctx: MemberContext, bot: BusinessBotId) {
  const { data } = await ctx.supabase
    .from("bot_installs")
    .select("id, workspace_id, bot, revision, status, engine_revision")
    .eq("workspace_id", ctx.workspaceId)
    .eq("bot", bot)
    .maybeSingle();
  return (data ?? null) as Pick<BotInstallRow, "id" | "workspace_id" | "bot" | "revision" | "status" | "engine_revision"> | null;
}

export type AddedDocument = { id: string; status: BotDocumentStatus; duplicate: boolean };

export async function addDocument(ctx: MemberContext, bot: BusinessBotId, file: File): Promise<{ ok: true; document: AddedDocument } | { ok: false; error: ActionError }> {
  if (file.size <= 0 || file.size > maxDocumentBytes) return { ok: false, error: "too_large" };
  const type = invoiceFileType(file.name, file.type);
  if (!type) return { ok: false, error: "file_type" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLike(type, bytes.slice(0, 64))) return { ok: false, error: "file_type" };
  const install = await getInstall(ctx, bot);
  if (!install) return { ok: false, error: "not_set_up" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  // Already here (the same file): nothing is stored twice.
  const { data: existing } = await ctx.supabase
    .from("bot_documents")
    .select("id, status")
    .eq("workspace_id", ctx.workspaceId)
    .eq("bot", bot)
    .eq("sha256", sha256)
    .maybeSingle();
  if (existing) return { ok: true, document: { id: existing.id, status: existing.status, duplicate: true } };

  const name = safeFileName(file.name);
  const path = `${ctx.workspaceId}/bots/${bot}/${crypto.randomUUID()}-${name}`;
  const up = await admin.storage.from(bucket).upload(path, bytes, { contentType: type, upsert: false });
  if (up.error) return { ok: false, error: "generic" };

  const { data, error } = await admin.rpc("add_bot_document", {
    p_user: ctx.user.id,
    p_workspace: ctx.workspaceId,
    p_bot: bot,
    p_storage_path: path,
    p_file_name: file.name.slice(0, 120) || name,
    p_mime_type: type,
    p_bytes: file.size,
    p_sha256: sha256,
  });
  const row = (Array.isArray(data) ? data[0] : data) as { document: BotDocumentRow; duplicate: boolean } | null;
  if (error || !row?.document) {
    await admin.storage.from(bucket).remove([path]);
    if (error?.code === "22023") return { ok: false, error: "not_set_up" };
    return { ok: false, error: "generic" };
  }
  if (row.duplicate) {
    // Sent twice at the same moment: keep the first file only.
    await admin.storage.from(bucket).remove([path]);
    return { ok: true, document: { id: row.document.id, status: row.document.status, duplicate: true } };
  }
  const sent = await sendDocument(install, row.document);
  return { ok: true, document: { id: row.document.id, status: sent.sent && sent.taken ? "queued" : "waiting", duplicate: false } };
}

/**
 * Documents left waiting (uploaded before the engine was connected, or before it took the
 * bot's settings) handed to it now, a few at a time. Does nothing until both are ready.
 */
export async function sendWaiting(ctx: MemberContext, bot: BusinessBotId, max = 10): Promise<number> {
  if (!engineConfigured()) return 0;
  const install = await getInstall(ctx, bot);
  if (!install || (install.status !== "testing" && install.status !== "live")) return 0;
  const { data } = await ctx.supabase
    .from("bot_documents")
    .select("id, storage_path, file_name, mime_type, bytes, sha256")
    .eq("workspace_id", ctx.workspaceId)
    .eq("bot", bot)
    .eq("status", "waiting")
    .order("created_at", { ascending: true })
    .limit(max);
  let sent = 0;
  for (const doc of data ?? []) {
    const r = await sendDocument(install, doc);
    if (r.sent && r.taken) sent++;
    else break;
  }
  return sent;
}

export async function deleteDocument(ctx: MemberContext, bot: BusinessBotId, id: string): Promise<{ ok: true } | { ok: false; error: ActionError }> {
  const { data: doc } = await ctx.supabase
    .from("bot_documents")
    .select("id, storage_path")
    .eq("id", id)
    .eq("workspace_id", ctx.workspaceId)
    .eq("bot", bot)
    .maybeSingle();
  if (!doc || !doc.storage_path.startsWith(`${ctx.workspaceId}/bots/${bot}/`)) return { ok: false, error: "invalid" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };
  const removed = await admin.storage.from(bucket).remove([doc.storage_path]);
  if (removed.error) return { ok: false, error: "generic" };
  const del = await admin.from("bot_documents").delete().eq("id", doc.id).eq("workspace_id", ctx.workspaceId);
  if (del.error) return { ok: false, error: "generic" };
  return { ok: true };
}

/** The read invoices as a CSV for Excel (only those really read). Null when there are none. */
export async function invoicesExport(ctx: MemberContext, lang: "en" | "tr"): Promise<string | null> {
  const docs = (await listDocuments(ctx, "invoices")).filter((d) => d.status === "read");
  if (!docs.length) return null;
  return invoicesCsv(
    docs.reverse().map((d) => ({ fileName: d.file_name, result: readInvoiceResult(d.result) })),
    lang,
  );
}
