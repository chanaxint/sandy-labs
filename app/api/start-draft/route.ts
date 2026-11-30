import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { importStartDraft } from "@/lib/data/importDraft";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ draft: z.unknown(), lang: z.enum(["en", "tr"]).default("en") });

/** Saves the start flow's draft (from this device) to the signed-in visitor's account as a new workspace. */
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail("invalid");
  const result = await importStartDraft(parsed.data.draft, parsed.data.lang);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ workspaceId: result.workspaceId }, { status: 201 });
}
