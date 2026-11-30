import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { approveStep } from "@/lib/agents/assistant";
import { brandStore } from "@/lib/data/brandStore";
import { sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ approve: z.boolean(), lang: z.enum(["en", "tr"]).default("en") });

/** Approve or reject a proposal (an agent step awaiting approval) in this workspace. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; stepId: string }> }) {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const { id, stepId } = await params;
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success || !z.uuid().safeParse(stepId).success) return fail("invalid");

  const bound = await brandStore(id, session.user.id);
  if (!bound.ok) return fail(bound.error);
  try {
    const result = await approveStep(bound.store, { stepId, userId: session.user.id, approve: parsed.data.approve, lang: parsed.data.lang });
    return NextResponse.json(result, { status: result.status === "ok" ? 200 : 409 });
  } catch {
    return fail("generic");
  }
}
