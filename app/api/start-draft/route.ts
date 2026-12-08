import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { guarded, hour, maxJsonBytes, tooMany, withinLimits } from "@/lib/account/guard";
import { sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { importStartDraft } from "@/lib/data/importDraft";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ draft: z.unknown(), lang: z.enum(["en", "tr"]).default("en") });

/** Saves the start flow's draft (from this device) to the signed-in visitor's account as a new workspace. 10 an hour per user. */
export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const parsed = body.safeParse(await readJson(request, maxJsonBytes));
  if (!parsed.success) return fail("invalid");
  if (!(await withinLimits({ bucket: "api:start-draft:user", key: session.user.id, windowSeconds: hour, max: 10 }))) return tooMany(hour);
  const result = await importStartDraft(parsed.data.draft, parsed.data.lang);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ workspaceId: result.workspaceId }, { status: 201 });
});
