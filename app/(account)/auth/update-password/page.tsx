import type { Metadata } from "next";
import Link from "next/link";
import { UpdatePasswordForm } from "@/components/account/AuthForms";
import { AuthShell } from "@/components/account/AuthShell";
import { NotConnected } from "@/components/account/NotConnected";
import { T } from "@/components/account/T";
import { authCopy } from "@/lib/account/copy";
import { sessionContext } from "@/lib/data/context";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "New password · Sandy Labs" };

/** Reached from the reset e-mail (via /auth/callback, which opens a recovery session). */
export default async function UpdatePasswordPage() {
  if (!isSupabaseConfigured()) return <NotConnected />;
  const c = authCopy.update;
  if (!(await sessionContext())) {
    return (
      <AuthShell eyebrow={c.eyebrow} title={c.expiredTitle} lede={c.expiredLede}>
        <Link href="/auth/reset" className="btn btn-solid">
          <T c={c.again} />
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell eyebrow={c.eyebrow} title={c.title} lede={c.lede}>
      <UpdatePasswordForm />
    </AuthShell>
  );
}
