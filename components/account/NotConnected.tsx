import { T } from "@/components/account/T";
import { SmartLink } from "@/components/ui/SmartLink";
import { accountCopy } from "@/lib/account/copy";

/**
 * What every account page shows while Supabase isn't configured: plainly that accounts
 * aren't connected yet. No form, no sign-in that can't work, no sample data.
 */
export function NotConnected() {
  const c = accountCopy.notConnected;
  return (
    <section aria-labelledby="not-connected-title" data-account-state="not-connected" className="mx-auto w-full max-w-[80rem] px-4 py-[clamp(4.5rem,12vw,9rem)] sm:px-6 md:px-10">
      <p className="eyebrow flex flex-wrap items-center gap-3">
        <span>
          <T c={c.eyebrow} />
        </span>
        <span className="rounded-full border border-line px-3 py-1 text-[0.68rem] tracking-[0.14em]">
          <T c={c.status} />
        </span>
      </p>
      <h1 id="not-connected-title" className="display-1 mt-6 max-w-[48rem]">
        <T c={c.title} />
      </h1>
      <p className="lede mt-6 max-w-[40rem] md:mt-8">
        <T c={c.lede} />
      </p>
      <p className="mt-5 max-w-[36rem] leading-relaxed text-stone">
        <T c={c.draft} />
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <SmartLink href="/#create" className="btn btn-solid">
          <T c={c.start} />
          <span aria-hidden>→</span>
        </SmartLink>
        <SmartLink href="/" className="btn btn-quiet">
          <T c={accountCopy.backHome} />
        </SmartLink>
      </div>
    </section>
  );
}
