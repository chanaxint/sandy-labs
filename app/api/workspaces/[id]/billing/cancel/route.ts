import { NextResponse, type NextRequest } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { cancelBotSubscription } from "@/lib/data/billing";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail, sameOrigin } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Cancels the brand's paid bot subscription at iyzico (owners only). 10 an hour per user. */
export const POST = guarded(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  if (!sameOrigin(request)) return fail("forbidden");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext((await params).id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:billing:cancel", key: session.user.id, windowSeconds: hour, max: 10 }))) return tooMany(hour);
  const result = await cancelBotSubscription(ctx);
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ ok: true });
});
