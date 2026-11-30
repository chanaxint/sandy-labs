"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { AuthError } from "@/lib/account/copy";
import { safeNext } from "@/lib/account/next";
import { siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Sign-up, sign-in, password reset and sign-out (Supabase e-mail + password, with e-mail
 * confirmation). Messages are codes (lib/account/copy.ts) and deliberately generic: no
 * answer tells whether an e-mail address has an account.
 */
export type AuthState = { error?: AuthError; email?: string };

const email = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));
const password = z.string().min(10).max(128);

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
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
  if (!e.success || !p || p.length > 128) return { error: "credentials", email: e.success ? e.data : undefined };
  const { error } = await supabase.auth.signInWithPassword({ email: e.data, password: p });
  if (error) return { error: error.status && error.status >= 500 ? "generic" : "credentials", email: e.data };
  redirect(safeNext(field(form, "next")));
}

export async function requestResetAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  if (!supabase) return { error: "generic" };
  const e = email.safeParse(field(form, "email"));
  if (!e.success) return { error: "invalid_email" };
  // Whatever the answer (unknown address, rate limit), the page says the same thing.
  await supabase.auth.resetPasswordForEmail(e.data, { redirectTo: callbackUrl("/auth/update-password") });
  redirect("/auth/check-email?kind=reset");
}

export async function updatePasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  if (!supabase) return { error: "generic" };
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { error: "session" };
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
