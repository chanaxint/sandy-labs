"use client";

import Link from "next/link";
import { PlanSummary } from "@/components/account/PlanSummary";
import { workspaceCopy } from "@/lib/account/copy";
import type { SubscriptionRow } from "@/lib/db/types";
import { pricePending } from "@/lib/ecosystem/plans";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

/**
 * The Plan tab's first part: the current subscription and its status, the teams it opens
 * (from servicesWithAccess on the server), and plainly what is and isn't happening with
 * billing: nothing is charged, prices are announced at launch, there is no checkout.
 */
export function SubscriptionStatus({
  workspaceId,
  subscription,
  openServices,
  previewOff,
}: {
  workspaceId: string;
  subscription: SubscriptionRow | null;
  openServices: ServiceId[];
  previewOff: boolean;
}) {
  const { lang } = useLang();
  const c = workspaceCopy.planManage;
  return (
    <section aria-labelledby="subscription-title" className="grid gap-10 lg:grid-cols-12 lg:gap-10" data-subscription-status={subscription?.status ?? "none"}>
      <div className="lg:col-span-5">
        <h2 id="subscription-title" className="eyebrow">
          {c.current[lang]}
        </h2>
        <div className="mt-5">
          <PlanSummary subscription={subscription} planHref="#plan-change" />
        </div>
      </div>
      <div className="grid content-start gap-8 lg:col-span-6 lg:col-start-7">
        <div>
          <h3 className="eyebrow">{c.access[lang]}</h3>
          {openServices.length ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {openServices.map((id) => {
                const s = getService(id);
                return s ? (
                  <li key={id}>
                    <Link href={`/workspace/${workspaceId}/service/${id}`} className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-[0.9rem] transition-colors hover:border-ink">
                      <span aria-hidden className="size-1.5 rounded-full" style={{ background: s.accent.base }} />
                      {s.name}
                    </Link>
                  </li>
                ) : null;
              })}
            </ul>
          ) : (
            <p className="mt-4 text-stone">{subscription && previewOff ? c.accessClosed[lang] : c.noAccess[lang]}</p>
          )}
        </div>
        <div className="rounded-[1.25rem] border border-line bg-cream p-5 sm:p-7">
          <p className="inline-flex rounded-full border border-line px-3 py-1 text-[0.8rem] tracking-wide text-stone">{pricePending[lang]}</p>
          <ul className="mt-5 grid gap-3 text-[0.95rem] leading-relaxed">
            {c.facts.map((f, i) => (
              <li key={i} className="flex gap-3">
                <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink/60" />
                <span>{f[lang]}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
