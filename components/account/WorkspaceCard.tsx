"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { LDate } from "@/components/account/T";
import { dashboardCopy, workspaceCopy } from "@/lib/account/copy";
import { planLabel, sectorLabel } from "@/lib/account/labels";
import type { SubscriptionRow, WorkspaceRow } from "@/lib/db/types";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

/** One brand on the dashboard: its name, industry, plan and services; opens its workspace. */
export function WorkspaceCard({ workspace, subscription }: { workspace: WorkspaceRow; subscription: SubscriptionRow | null }) {
  const { lang } = useLang();
  const services = (subscription?.services ?? []).map((id) => getService(id)).filter((s) => s !== undefined);
  const accent = { "--accent": services[0]?.accent.base ?? "var(--color-ink)" } as CSSProperties;
  const sector = sectorLabel(workspace.sector);
  return (
    <Link href={`/workspace/${workspace.id}`} style={accent} className="card-link h-full gap-3 py-7 pr-2">
      <p className="eyebrow">
        {dashboardCopy.created[lang]} <LDate iso={workspace.created_at} />
      </p>
      <h3 className="display-3">{workspace.brand_name ?? workspaceCopy.unnamed[lang]}</h3>
      {sector ? <p className="text-stone">{sector[lang]}</p> : null}
      <p className="mt-2 text-[0.95rem]">
        {subscription ? (
          <>
            {planLabel(subscription.plan_id)[lang]}
            <span className="text-stone"> · {workspaceCopy.overview.status[subscription.status][lang]}</span>
          </>
        ) : (
          <span className="text-stone">{dashboardCopy.noPlan[lang]}</span>
        )}
      </p>
      {services.length ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.85rem] text-ink/75">
          {services.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: s.accent.base }} />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      <span className="mt-auto flex items-center gap-2 pt-3 text-[0.95rem]">
        {dashboardCopy.open[lang]}
        <span aria-hidden className="card-arrow">
          →
        </span>
      </span>
    </Link>
  );
}
