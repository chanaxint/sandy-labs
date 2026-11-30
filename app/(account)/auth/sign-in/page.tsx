import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/account/AuthForms";
import { AuthShell } from "@/components/account/AuthShell";
import { NotConnected } from "@/components/account/NotConnected";
import { authCopy } from "@/lib/account/copy";
import { safeNext } from "@/lib/account/next";
import { param, type SearchParams } from "@/lib/account/params";
import { sessionContext } from "@/lib/data/context";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Sign in · Sandy Labs" };

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  if (!isSupabaseConfigured()) return <NotConnected />;
  const next = safeNext(await param(searchParams, "next"));
  if (await sessionContext()) redirect(next);
  const error = await param(searchParams, "error");
  const c = authCopy.signIn;
  return (
    <AuthShell eyebrow={c.eyebrow} title={c.title} lede={c.lede}>
      <SignInForm next={next} initialError={error === "link" ? "link" : undefined} />
    </AuthShell>
  );
}
