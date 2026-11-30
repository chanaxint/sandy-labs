import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountHeader } from "@/components/account/AccountHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { sessionContext } from "@/lib/data/context";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Your account · Sandy Labs",
  robots: { index: false, follow: false },
};

/** The account pages (sign-in, the dashboard, a brand workspace): their bar and the site's footer. */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const session = configured ? await sessionContext() : null;
  return (
    <div className="flex min-h-dvh flex-col bg-ivory text-ink">
      <AccountHeader signedIn={Boolean(session)} configured={configured} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
