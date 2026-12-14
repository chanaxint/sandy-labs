import { NextResponse, type NextRequest } from "next/server";
import { guarded, hour, tooMany, withinLimits } from "@/lib/account/guard";
import { chargeHistory } from "@/lib/data/billing";
import { memberContext, sessionContext } from "@/lib/data/context";
import { fail } from "@/lib/data/http";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** The brand's charges, read from iyzico when asked (not stored here). 60 an hour per user. */
export const GET = guarded(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  if (!isSupabaseConfigured()) return fail("not_configured");
  const session = await sessionContext();
  if (!session) return fail("signed_out");
  const ctx = await memberContext((await params).id);
  if (!ctx) return fail("not_member");
  if (!(await withinLimits({ bucket: "api:billing:history", key: session.user.id, windowSeconds: hour, max: 60 }))) return tooMany(hour);
  const charges = await chargeHistory(ctx);
  if (!charges) return fail("provider");
  return NextResponse.json({ charges }, { headers: { "cache-control": "no-store" } });
});
