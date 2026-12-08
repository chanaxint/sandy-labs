import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, maxJsonBytes, tooMany, withinLimits } from "@/lib/account/guard";
import { retryTask } from "@/lib/agents/assistant";
import type { AssistantTurnResult } from "@/lib/agents/contracts";
import { brandStore } from "@/lib/data/brandStore";
import { sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** A retry runs a specialist again: same ceiling as the assistant route (see there for the hosting plan's limits). */
export const maxDuration = 150;

const body = z.object({ lang: z.enum(["en", "tr"]).default("en") });

/**
 * "Try again" on a failed task: the same brief to the same specialist (lib/agents retryTask:
 * only failed tasks of this workspace, at most twice each, within the limits; the task is
 * claimed atomically so a double click runs it once). 10 retries an hour per workspace.
 * The answer is the assistant's own result, shown as it is.
 */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string; taskId: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const { id, taskId } = await params;
  const parsed = body.safeParse((await readJson(request, maxJsonBytes)) ?? {});
  if (!parsed.success || !z.uuid().safeParse(taskId).success) return fail("invalid");

  const bound = await brandStore(id, session.user.id);
  if (!bound.ok) {
    if (bound.error === "not_member") return fail("not_member");
    return NextResponse.json({ status: "not_configured", reply: "" } satisfies AssistantTurnResult);
  }
  if (!(await withinLimits({ bucket: "api:retry:workspace", key: bound.store.workspaceId, windowSeconds: hour, max: 10 }))) return tooMany(hour);
  try {
    const result = await retryTask(bound.store, { taskId, userId: session.user.id, lang: parsed.data.lang });
    return NextResponse.json(result satisfies AssistantTurnResult);
  } catch {
    return NextResponse.json({ status: "error", reply: "" } satisfies AssistantTurnResult);
  }
});
