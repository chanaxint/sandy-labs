import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { day, guarded, maxJsonBytes, minute, tooMany, withinLimits } from "@/lib/account/guard";
import { runAssistantTurn } from "@/lib/agents/assistant";
import type { AssistantTurnResult } from "@/lib/agents/contracts";
import { brandStore } from "@/lib/data/brandStore";
import { sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { getService, serviceIds, type ServiceId } from "@/lib/ecosystem/services";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * The assistant's turn has its own deadline of ~125 s (lib/agents/team.ts); the function
 * may run a little longer to save the outcome. Vercel caps this by plan: check the plan's
 * current maximum duration (without Fluid compute, Hobby stops at 60 s), or the platform
 * ends long turns before the assistant does.
 */
export const maxDuration = 150;

const body = z.object({
  message: z.string().trim().min(1).max(4000),
  lang: z.enum(["en", "tr"]).default("en"),
  /** Sent from a team's page: that service is named as context; Sandy still routes the brief. */
  serviceId: z.enum(serviceIds as [ServiceId, ...ServiceId[]]).optional(),
});

/**
 * One brief to the brand's team: the signed-in member's message goes to the Sandy
 * assistant (lib/agents/assistant.ts) with a BrandStore bound to this workspace. The
 * answer is the assistant's own result (ok, not_configured, limit_reached,
 * service_not_included, error); the page shows each honestly. Limits: 20 briefs a minute
 * per member, 200 a day per workspace (on top of the workspace's own task and spend limits).
 */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const parsed = body.safeParse(await readJson(request, maxJsonBytes));
  if (!parsed.success) return fail("invalid");
  if (!(await withinLimits({ bucket: "api:assistant:user", key: session.user.id, windowSeconds: minute, max: 20 }))) return tooMany(minute);

  const bound = await brandStore((await params).id, session.user.id);
  if (!bound.ok) {
    if (bound.error === "not_member") return fail("not_member");
    // The server can't write the team's work yet: the same honest state as no AI provider.
    return NextResponse.json({ status: "not_configured", reply: "" } satisfies AssistantTurnResult);
  }
  if (!(await withinLimits({ bucket: "api:assistant:workspace", key: bound.store.workspaceId, windowSeconds: day, max: 200 }))) return tooMany(day);

  const { message, lang, serviceId } = parsed.data;
  // A brief from a team's page names that team for Sandy; the routing stays Sandy's.
  const service = serviceId ? getService(serviceId) : undefined;
  const text = service ? (lang === "tr" ? `[${service.name} ekibi için] ${message}` : `[For the ${service.name} team] ${message}`) : message;
  try {
    const result = await runAssistantTurn(bound.store, { message: text, userId: session.user.id, lang });
    return NextResponse.json(result satisfies AssistantTurnResult);
  } catch {
    return NextResponse.json({ status: "error", reply: "" } satisfies AssistantTurnResult);
  }
});
