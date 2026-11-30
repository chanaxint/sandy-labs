import type { ReactNode } from "react";
import { T } from "@/components/account/T";
import type { Localized } from "@/lib/i18n/types";

/**
 * An auth page: the words on the left in the editorial voice of the site, the form on a
 * cream panel on the right (stacked on phones).
 */
export function AuthShell({ eyebrow, title, lede, children }: { eyebrow: Localized; title: Localized; lede: Localized; children?: ReactNode }) {
  return (
    <section aria-labelledby="auth-title" className="mx-auto grid w-full max-w-[80rem] gap-10 px-4 py-[clamp(3.5rem,9vw,7.5rem)] sm:px-6 md:grid-cols-12 md:gap-8 md:px-10">
      <header className="md:col-span-6 md:pr-8">
        <p className="eyebrow">
          <T c={eyebrow} />
        </p>
        <h1 id="auth-title" className="display-2 mt-5 md:mt-6">
          <T c={title} />
        </h1>
        <p className="lede mt-6 max-w-[34rem]">
          <T c={lede} />
        </p>
      </header>
      {children ? <div className="rounded-[1.25rem] border border-line bg-cream p-5 sm:p-8 md:col-span-5 md:col-start-8 md:self-start">{children}</div> : null}
    </section>
  );
}
