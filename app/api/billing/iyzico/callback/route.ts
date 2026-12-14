import { NextResponse, type NextRequest } from "next/server";
import { clientIp, guarded, hour, withinLimits } from "@/lib/account/guard";
import { iyzicoConfigured } from "@/lib/billing/iyzico";
import { completeCheckout } from "@/lib/data/billing";
import { isSupabaseConfigured, siteUrl } from "@/lib/supabase/env";

/**
 * Where iyzico sends the customer back after its checkout form (a form POST from iyzico's
 * page, so no same-origin check and no session needed). Only the token is taken from the
 * post; the subscription itself is read from iyzico's API (lib/data/billing.ts
 * completeCheckout). Then back to the brand's Bots page, saying how it went.
 */
export const POST = guarded(async (request: NextRequest) => {
  const back = (path: string) => NextResponse.redirect(`${siteUrl()}${path}`, 303);
  if (!isSupabaseConfigured() || !iyzicoConfigured()) return back("/dashboard");
  if (!(await withinLimits({ bucket: "api:billing:callback", key: clientIp(request.headers), windowSeconds: hour, max: 60 }))) return back("/dashboard");
  let token = "";
  try {
    const form = await request.formData();
    const t = form.get("token");
    token = typeof t === "string" ? t : "";
  } catch {
    token = "";
  }
  const done = await completeCheckout(token);
  if (!done.workspaceId) return back("/dashboard");
  return back(`/workspace/${done.workspaceId}/bots?billing=${done.ok ? "done" : "failed"}#plan`);
});
