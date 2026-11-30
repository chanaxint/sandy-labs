import type { Metadata } from "next";
import { ResetForm } from "@/components/account/AuthForms";
import { AuthShell } from "@/components/account/AuthShell";
import { NotConnected } from "@/components/account/NotConnected";
import { authCopy } from "@/lib/account/copy";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Reset your password · Sandy Labs" };

export default function ResetPage() {
  if (!isSupabaseConfigured()) return <NotConnected />;
  const c = authCopy.reset;
  return (
    <AuthShell eyebrow={c.eyebrow} title={c.title} lede={c.lede}>
      <ResetForm />
    </AuthShell>
  );
}
