import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { NotConnected } from "@/components/account/NotConnected";
import { T } from "@/components/account/T";
import { myAccountCopy as c } from "@/lib/account/copy";
import { deletionPlan } from "@/lib/data/account";
import { sessionContext } from "@/lib/data/context";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Your account · Sandy Labs", robots: { index: false } };

/** The person's data: download it all, or delete the account (lib/data/account.ts). */
export default async function AccountPage() {
  if (!isSupabaseConfigured()) return <NotConnected />;
  const session = await sessionContext();
  if (!session) redirect("/auth/sign-in?next=/account");
  const plan = await deletionPlan(session).catch(() => null);
  const brands = (list: { id: string; name: string | null }[], label: typeof c.willDelete, attr: string) =>
    list.length ? (
      <div className="mt-4" data-plan={attr}>
        <p className="text-[0.85rem] tracking-[0.08em] text-stone uppercase">
          <T c={label} />
        </p>
        <ul className="mt-1 list-disc pl-5">
          {list.map((b) => (
            <li key={b.id}>{b.name ?? <T c={c.unnamed} />}</li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 py-[clamp(3.5rem,8vw,6.5rem)] sm:px-6 md:px-10">
      <p className="eyebrow">
        <T c={c.eyebrow} />
      </p>
      <h1 className="display-2 mt-5">
        <T c={c.title} />
      </h1>
      <p className="lede mt-6 max-w-[40rem]">
        <T c={c.lede} />
      </p>

      <section aria-labelledby="export-title" className="mt-14 border-t border-line pt-8">
        <h2 id="export-title" className="text-[1.35rem] font-medium">
          <T c={c.exportTitle} />
        </h2>
        <p className="mt-3 max-w-[40rem] leading-relaxed text-stone">
          <T c={c.exportText} />
        </p>
        <a href="/api/account/export" download className="btn btn-solid mt-6 inline-flex" data-export-data>
          <T c={c.exportButton} />
        </a>
      </section>

      <section aria-labelledby="delete-title" className="mt-14 border-t border-line pt-8">
        <h2 id="delete-title" className="text-[1.35rem] font-medium">
          <T c={c.deleteTitle} />
        </h2>
        <p className="mt-3 max-w-[40rem] leading-relaxed text-stone">
          <T c={c.deleteText} />
        </p>
        {plan ? (
          <>
            {brands(plan.remove, c.willDelete, "remove")}
            {brands(plan.leave, c.willLeave, "leave")}
            {brands(plan.blocked, c.blocked, "blocked")}
          </>
        ) : null}
        <p className="mt-6 text-[0.92rem] text-stone">
          <T c={c.reauthNote} />
        </p>
        <div className="mt-4">
          <DeleteAccount email={session.user.email ?? ""} />
        </div>
      </section>
    </div>
  );
}
