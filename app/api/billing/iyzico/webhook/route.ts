import { NextResponse, type NextRequest } from "next/server";
import { clientIp, guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { iyzicoConfigured } from "@/lib/billing/iyzico";
import { syncFromIyzico } from "@/lib/data/billing";
import { fail, readJson } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * iyzico's notification that a subscription changed (a charge went through or failed, it was
 * canceled). The body is only a hint: the subscription named in it is read again from iyzico's
 * API and stored as iyzico says (lib/data/billing.ts syncFromIyzico), so a forged call can do
 * no more than make us ask iyzico. The answer is the same whatever happened.
 */
export const POST = guarded(async (request: NextRequest) => {
  if (!isSupabaseConfigured() || !iyzicoConfigured()) return fail("not_configured");
  if (!(await withinLimits({ bucket: "api:billing:webhook", key: clientIp(request.headers), windowSeconds: hour, max: 600 }))) return tooMany(hour);
  const body = (await readJson(request, 16 * 1024)) as Record<string, unknown> | null;
  const ref = body?.subscriptionReferenceCode ?? body?.referenceCode;
  if (typeof ref === "string" && /^[\w-]{1,100}$/.test(ref)) await syncFromIyzico(ref);
  return NextResponse.json({ received: true });
});
