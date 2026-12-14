import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { startCardUpdate } from "@/lib/data/billing";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, readJson, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const body = z.object({ lang: z.enum(["tr", "en"]) });

/** Opens iyzico's card-update form for the brand's paid subscription (owners only). 10 an hour per user. */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext((await params).id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:billing:card", key: session.user.id, windowSeconds: hour, max: 10 }))) return tooMany(hour);
  const parsed = body.safeParse(await readJson(request, 1024));
  if (!parsed.success) return fail("invalid");
  const result = await startCardUpdate(ctx, parsed.data.lang);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ content: result.content }, { headers: { "cache-control": "no-store" } });
});
