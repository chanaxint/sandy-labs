import "server-only";
import type { ActionError } from "@/lib/account/copy";
import type { BrandFileRow } from "@/lib/db/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MemberContext } from "./context";

/**
 * Brand files: kept in the private Supabase Storage bucket "brand-files", always under
 * `<workspaceId>/<uuid>-<safe name>`, indexed in `brand_files`. Storage objects are
 * written, signed and removed with the admin client, only after the caller's membership
 * check (MemberContext); the index rows go through the member's own client (RLS).
 */
export const bucket = "brand-files";
/** 8 MB: under the proxy's request-body buffer (10 MB) with room for the form. */
export const maxFileBytes = 8 * 1024 * 1024;
/** How long an "Open" link works. */
export const signedUrlSeconds = 120;

const allowed: Record<string, string[]> = {
  "image/png": ["png"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "image/svg+xml": ["svg"],
  "application/pdf": ["pdf"],
  "text/plain": ["txt"],
  "text/markdown": ["md"],
  "text/csv": ["csv"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ["docx"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ["xlsx"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ["pptx"],
  "video/mp4": ["mp4"],
  "video/webm": ["webm"],
};

/** Lower-case letters, digits, dots and dashes only; at most 80 characters, extension kept. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  const dot = cleaned.lastIndexOf(".");
  const ext = dot > 0 ? cleaned.slice(dot) : "";
  const stem = (dot > 0 ? cleaned.slice(0, dot) : cleaned).slice(0, 80 - ext.length) || "file";
  return `${stem}${ext}`;
}

/** The file's type if it is one we keep (its reported type must match its extension). */
export function checkFileType(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const type = file.type.toLowerCase();
  if (allowed[type]?.includes(ext)) return type;
  // Some browsers send no type (or a generic one) for .md and .csv.
  if (!type || type === "application/octet-stream") {
    const match = Object.entries(allowed).find(([, exts]) => exts.includes(ext));
    if (match && ["md", "csv", "txt"].includes(ext)) return match[0];
  }
  return null;
}

export type FileWithLink = BrandFileRow & { url: string | null };

export async function listFiles({ supabase, workspaceId }: MemberContext): Promise<FileWithLink[]> {
  const { data, error } = await supabase.from("brand_files").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Could not read files");
  const files = (data ?? []).filter((f) => f.storage_path.startsWith(`${workspaceId}/`));
  if (!files.length) return [];
  const admin = createAdminClient();
  if (!admin) return files.map((f) => ({ ...f, url: null }));
  const { data: signed } = await admin.storage.from(bucket).createSignedUrls(
    files.map((f) => f.storage_path),
    signedUrlSeconds,
  );
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return files.map((f) => ({ ...f, url: urls.get(f.storage_path) ?? null }));
}

export async function uploadFile(ctx: MemberContext, file: File, label: string | null): Promise<{ ok: true } | { ok: false; error: ActionError }> {
  if (file.size <= 0 || file.size > maxFileBytes) return { ok: false, error: "too_large" };
  const type = checkFileType(file);
  if (!type) return { ok: false, error: "file_type" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };

  const path = `${ctx.workspaceId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const up = await admin.storage.from(bucket).upload(path, file, { contentType: type, upsert: false });
  if (up.error) return { ok: false, error: "generic" };
  const row = await ctx.supabase.from("brand_files").insert({
    workspace_id: ctx.workspaceId,
    storage_path: path,
    mime_type: type,
    bytes: file.size,
    label: label?.trim().slice(0, 120) || null,
    uploaded_by: ctx.user.id,
  });
  if (row.error) {
    await admin.storage.from(bucket).remove([path]);
    return { ok: false, error: "generic" };
  }
  return { ok: true };
}

export async function deleteFile(ctx: MemberContext, fileId: string): Promise<{ ok: true } | { ok: false; error: ActionError }> {
  const { data: file } = await ctx.supabase.from("brand_files").select("id, storage_path").eq("id", fileId).eq("workspace_id", ctx.workspaceId).maybeSingle();
  if (!file || !file.storage_path.startsWith(`${ctx.workspaceId}/`)) return { ok: false, error: "invalid" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_missing" };
  const removed = await admin.storage.from(bucket).remove([file.storage_path]);
  if (removed.error) return { ok: false, error: "generic" };
  const del = await ctx.supabase.from("brand_files").delete().eq("id", file.id).eq("workspace_id", ctx.workspaceId);
  if (del.error) return { ok: false, error: "generic" };
  return { ok: true };
}
