import { NextResponse, type NextRequest } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { memberContext, sessionContext } from "@/lib/data/context";
import { maxFileBytes, uploadFile } from "@/lib/data/files";
import { fail, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Uploads one file (multipart: `file`, optional `label`) to the workspace's private storage. 30 an hour per workspace. */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > maxFileBytes + 64 * 1024) return fail("too_large");
  if (!(await sessionContext())) return fail("signed_out");
  const ctx = await memberContext((await params).id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:files:workspace", key: ctx.workspaceId, windowSeconds: hour, max: 30 }))) return tooMany(hour);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("invalid");
  }
  const file = form.get("file");
  const label = form.get("label");
  if (!(file instanceof File)) return fail("invalid");
  const result = await uploadFile(ctx, file, typeof label === "string" ? label : null);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ ok: true }, { status: 201 });
});
