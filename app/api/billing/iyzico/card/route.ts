import { NextResponse, type NextRequest } from "next/server";
import { clientIp, guarded, hour, withinLimits } from "@/lib/account/guard";
import { iyzicoConfigured } from "@/lib/billing/iyzico";
import { afterCardUpdate } from "@/lib/data/billing";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Where iyzico sends the customer back after its card-update form (a POST from iyzico's page).
 * Nothing posted is believed: the brand's subscription is read again from iyzico's API, then
 * back to its Bots page. A forged call can only cause that re-read.
 */
export const POST = guarded(async (request: NextRequest) => {
  const back = (path: string) => NextResponse.redirect(`${siteUrl()}${path}`, 303);
  const w = request.nextUrl.searchParams.get("w") ?? "";
  if (!isSupabaseConfigured() || !iyzicoConfigured() || !uuid.test(w)) return back("/dashboard");
  if (!(await withinLimits({ bucket: "api:billing:card-callback", key: clientIp(request.headers), windowSeconds: hour, max: 60 }))) return back("/dashboard");
  await afterCardUpdate(w);
  return back(`/workspace/${w}/bots?billing=card#plan`);
});
