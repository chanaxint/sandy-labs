"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AuthError } from "@/lib/account/copy";
import { clientIp, hour, minute, withinLimits } from "@/lib/account/guard";
import { safeNext } from "@/lib/account/next";
import { siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Sign-up, sign-in, password reset and sign-out (Supabase e-mail + password, with e-mail
 * confirmation). Messages are codes (lib/account/copy.ts) and deliberately generic: no
 * answer tells whether an e-mail address has an account. Each is rate limited (fixed
 * windows, keys hashed: lib/data/rateLimit.ts); a limit answers "rate_limited", the same
 * words whatever the address.
 */
export type AuthState = { error?: AuthError; email?: string; sent?: boolean };

const email = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));
const password = z.string().min(10).max(128);

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

async function ip() {
  return clientIp(await headers());
}

function callbackUrl(next: string) {
  return `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;
}

export async function signUpAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  if (!supabase) return { error: "generic" };
  const e = email.safeParse(field(form, "email"));
  if (!e.success) return { error: "invalid_email" };
  const p = field(form, "password");
  if (!password.safeParse(p).success) return { error: "password_short", email: e.data };
  if (p !== field(form, "confirm")) return { error: "password_mismatch", email: e.data };
  const next = safeNext(field(form, "next"));
  if (!(await withinLimits({ bucket: "auth:sign-up:ip", key: await ip(), windowSeconds: hour, max: 5 }))) {
    return { error: "rate_limited", email: e.data };
  }

  const { error } = await supabase.auth.signUp({ email: e.data, password: p, options: { emailRedirectTo: callbackUrl(next) } });
  // A weak or breached password is the one answer that says nothing about the address.
  if (error?.code === "weak_password") return { error: "password_short", email: e.data };
  if (error) return { error: "generic", email: e.data };
  // Supabase answers the same way for a new and an existing address (with confirmation on).
  redirect("/auth/check-email?kind=signup");
}

export async function signInAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  if (!supabase) return { error: "generic" };
  const e = email.safeParse(field(form, "email"));
  const p = field(form, "password");
  const addr = await ip();
  // Counted before the details are checked: guessing is what the limit is for.
  const allowed = await withinLimits(
    { bucket: "auth:sign-in:ip", key: addr, windowSeconds: 10 * minute, max: 30 },
    { bucket: "auth:sign-in:ip-email", key: `${addr}|${e.success ? e.data : ""}`, windowSeconds: 10 * minute, max: 10 },
  );
  if (!allowed) return { error: "rate_limited", email: e.success ? e.data : undefined };
  if (!e.success || !p || p.length > 128) return { error: "credentials", email: e.success ? e.data : undefined };
  const { error } = await supabase.auth.signInWithPassword({ email: e.data, password: p });
  if (error) return { error: error.status && error.status >= 500 ? "generic" : "credentials", email: e.data };
  redirect(safeNext(field(form, "next")));
}

/**
 * Sign-in with a one-time code by e-mail (no password): the first step sends the code to an
 * existing account only (`shouldCreateUser: false`); every address gets the same answer.
 * The second step checks the code. Codes need the Supabase e-mail template to show
 * `{{ .Token }}` (docs/supabase-setup.md).
 */
export async function codeSignInAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  if (!supabase) return { error: "generic" };
  const e = email.safeParse(field(form, "email"));
  if (!e.success) return { error: "invalid_email" };
  const addr = await ip();
  const code = field(form, "code").replace(/\s+/g, "");
  if (!code) {
    const allowed = await withinLimits(
      { bucket: "auth:code-send:ip", key: addr, windowSeconds: hour, max: 20 },
      { bucket: "auth:code-send:email", key: e.data, windowSeconds: hour, max: 5 },
    );
    if (!allowed) return { error: "rate_limited", email: e.data };
    // Unknown addresses fail here; the answer stays the same so it tells nothing.
    await supabase.auth.signInWithOtp({ email: e.data, options: { shouldCreateUser: false } });
    return { sent: true, email: e.data };
  }
  const allowed = await withinLimits(
    { bucket: "auth:code-check:ip", key: addr, windowSeconds: 10 * minute, max: 30 },
    { bucket: "auth:code-check:email", key: e.data, windowSeconds: 10 * minute, max: 8 },
  );
  if (!allowed) return { error: "rate_limited", email: e.data, sent: true };
  if (!/^\d{6,10}$/.test(code)) return { error: "code", email: e.data, sent: true };
  const { error } = await supabase.auth.verifyOtp({ email: e.data, token: code, type: "email" });
  if (error) return { error: error.status && error.status >= 500 ? "generic" : "code", email: e.data, sent: true };
  redirect(safeNext(field(form, "next")));
}

export async function requestResetAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  if (!supabase) return { error: "generic" };
  const e = email.safeParse(field(form, "email"));
  if (!e.success) return { error: "invalid_email" };
  const allowed = await withinLimits(
    { bucket: "auth:reset:ip", key: await ip(), windowSeconds: hour, max: 10 },
    { bucket: "auth:reset:email", key: e.data, windowSeconds: hour, max: 3 },
  );
  if (!allowed) return { error: "rate_limited", email: e.data };
  // Whatever the answer (unknown address, rate limit), the page says the same thing.
  await supabase.auth.resetPasswordForEmail(e.data, { redirectTo: callbackUrl("/auth/update-password") });
  redirect("/auth/check-email?kind=reset");
}

export async function updatePasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  if (!supabase) return { error: "generic" };
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { error: "session" };
  if (!(await withinLimits({ bucket: "auth:update-password:user", key: data.claims.sub, windowSeconds: hour, max: 10 }))) {
    return { error: "rate_limited" };
  }
  const p = field(form, "password");
  if (!password.safeParse(p).success) return { error: "password_short" };
  if (p !== field(form, "confirm")) return { error: "password_mismatch" };
  const { error } = await supabase.auth.updateUser({ password: p });
  if (error?.code === "weak_password") return { error: "password_short" };
  if (error) return { error: "generic" };
  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/auth/sign-in");
}
