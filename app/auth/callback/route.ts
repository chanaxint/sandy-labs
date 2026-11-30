import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/account/next";
import { createClient } from "@/lib/supabase/server";

/**
 * Where the e-mail links land (sign-up confirmation, password reset). Either a PKCE
 * `code` (exchanged for a session) or a `token_hash` + `type` (verified), then on to
 * `next`, which may only be a path on this site (lib/account/next.ts: no open redirect).
 * A bad or expired link goes to sign-in with a message.
 */
const otpTypes: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const to = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin));

  const supabase = await createClient();
  if (!supabase) return to(`/auth/sign-in?next=${encodeURIComponent(next)}`);

  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type && otpTypes.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }
  if (!ok) return to(`/auth/sign-in?error=link&next=${encodeURIComponent(next)}`);
  return to(type === "recovery" ? "/auth/update-password" : next);
}
