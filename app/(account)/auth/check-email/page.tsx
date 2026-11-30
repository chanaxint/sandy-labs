import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/account/AuthShell";
import { NotConnected } from "@/components/account/NotConnected";
import { T } from "@/components/account/T";
import { accountCopy, authCopy } from "@/lib/account/copy";
import { param, type SearchParams } from "@/lib/account/params";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Check your inbox · Sandy Labs" };

/** After sign-up (confirm the e-mail) or a reset request (open the link). */
export default async function CheckEmailPage({ searchParams }: { searchParams: SearchParams }) {
  if (!isSupabaseConfigured()) return <NotConnected />;
  const reset = (await param(searchParams, "kind")) === "reset";
  const c = authCopy.checkEmail;
  return (
    <AuthShell eyebrow={c.eyebrow} title={reset ? c.resetTitle : c.signupTitle} lede={reset ? c.resetLede : c.signupLede}>
      <p className="leading-relaxed text-ink/80">
        <T c={c.spam} />
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={reset ? "/auth/reset" : "/auth/sign-up"} className="btn btn-quiet">
          <T c={reset ? authCopy.reset.submit : accountCopy.signUp} />
        </Link>
        <Link href="/auth/sign-in" className="btn btn-solid">
          <T c={accountCopy.signIn} />
        </Link>
      </div>
    </AuthShell>
  );
}
