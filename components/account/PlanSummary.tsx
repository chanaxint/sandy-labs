"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { workspaceCopy } from "@/lib/account/copy";
import { planLabel } from "@/lib/account/labels";
import type { SubscriptionRow } from "@/lib/db/types";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

/** The workspace's plan and its services, each marked pending while billing isn't open. */
export function PlanSummary({ subscription, planHref }: { subscription: SubscriptionRow | null; planHref: string }) {
  const { lang } = useLang();
  const c = workspaceCopy.overview;
  if (!subscription) {
    return (
      <div>
        <p className="text-stone">{c.noPlan[lang]}</p>
        <Link href={planHref} className="btn btn-quiet mt-5">
          {c.choosePlan[lang]}
          <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }
  const pending = subscription.status === "pending";
  return (
    <div>
      <p className="font-serif text-[1.6rem] leading-tight">{planLabel(subscription.plan_id)[lang]}</p>
      <p className="mt-2 inline-flex rounded-full border border-line px-3 py-1 text-[0.8rem] tracking-wide text-stone" data-plan-status={subscription.status}>
        {pending ? c.pending[lang] : c.status[subscription.status][lang]}
      </p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {subscription.services.map((id) => {
          const s = getService(id);
          if (!s) return null;
          return (
            <li key={id} style={{ "--accent": s.accent.base } as CSSProperties} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
              <Link href={s.route} className="text-link flex items-center gap-2">
                <span aria-hidden className="size-2 rounded-full bg-[var(--accent)]" />
                {s.name}
              </Link>
              <span className="text-[0.85rem] text-stone">{pending ? c.status.pending[lang] : c.status[subscription.status][lang]}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
