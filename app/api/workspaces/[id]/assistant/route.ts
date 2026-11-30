import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { runAssistantTurn } from "@/lib/agents/assistant";
import type { AssistantTurnResult } from "@/lib/agents/contracts";
import { brandStore } from "@/lib/data/brandStore";
import { sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ message: z.string().trim().min(1).max(4000), lang: z.enum(["en", "tr"]).default("en") });

/**
 * One brief to the brand's team: the signed-in member's message goes to the Sandy
 * assistant (lib/agents/assistant.ts) with a BrandStore bound to this workspace. The
 * answer is the assistant's own result (ok, not_configured, limit_reached,
 * service_not_included, error); the page shows each honestly.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const parsed = body.safeParse(await readJson(request));
  if (!parsed.success) return fail("invalid");

  const bound = await brandStore((await params).id, session.user.id);
  if (!bound.ok) {
    if (bound.error === "not_member") return fail("not_member");
    // The server can't write the team's work yet: the same honest state as no AI provider.
    return NextResponse.json({ status: "not_configured", reply: "" } satisfies AssistantTurnResult);
  }
  try {
    const result = await runAssistantTurn(bound.store, { message: parsed.data.message, userId: session.user.id, lang: parsed.data.lang });
    return NextResponse.json(result satisfies AssistantTurnResult);
  } catch {
    return NextResponse.json({ status: "error", reply: "" } satisfies AssistantTurnResult);
  }
}
