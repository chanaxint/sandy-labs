"use client";

import Link from "next/link";
import { signOutAction } from "@/app/(account)/auth/actions";
import { SandyMark } from "@/components/brand/SandyLogo";
import { LangSwitch } from "@/components/ui/LangSwitch";
import { SmartLink } from "@/components/ui/SmartLink";
import { accountCopy, myAccountCopy } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";
import { copy } from "@/lib/site/copy";

/**
 * The account pages' bar: the Sandy Labs mark (home), the visitor's brands and sign-out
 * when signed in (sign-in otherwise, once accounts are connected), and the language.
 */
export function AccountHeader({ signedIn, configured }: { signedIn: boolean; configured: boolean }) {
  const { lang } = useLang();
  const c = accountCopy;
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-ivory/95 text-ink backdrop-blur-[2px]">
      <div className="mx-auto flex h-16 w-full max-w-[80rem] items-center justify-between gap-4 px-4 sm:px-6 md:h-[4.5rem] md:px-10">
        <SmartLink href="/" className="flex items-center gap-2.5" ariaLabel={copy.home[lang]}>
          <SandyMark className="h-7 w-auto" weight={2.2} />
          <span className="font-serif text-[1.35rem] leading-none">Sandy Labs</span>
        </SmartLink>
        <nav aria-label={c.accountNav[lang]} className="flex items-center gap-4 text-[0.95rem] sm:gap-6">
          {signedIn ? (
            <>
              <Link href="/dashboard" className="text-link hidden py-1 sm:inline">
                {c.brandsLink[lang]}
              </Link>
              <Link href="/account" className="text-link hidden py-1 sm:inline">
                {myAccountCopy.link[lang]}
              </Link>
              <form action={signOutAction}>
                <button type="submit" className="text-link py-1">
                  {c.signOut[lang]}
                </button>
              </form>
            </>
          ) : configured ? (
            <Link href="/auth/sign-in" className="text-link py-1">
              {c.signIn[lang]}
            </Link>
          ) : null}
          <LangSwitch label={c.language[lang]} />
        </nav>
      </div>
    </header>
  );
}
