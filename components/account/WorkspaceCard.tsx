"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { LDate } from "@/components/account/T";
import { dashboardCopy, workspaceCopy } from "@/lib/account/copy";
import { planLabel, sectorLabel } from "@/lib/account/labels";
import type { SubscriptionRow, WorkspaceRow } from "@/lib/db/types";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

/**
 * One brand on the dashboard: its name, industry, plan and its status, the teams it
 * opens, what waits for the customer (proposals to approve, failed tasks), and quick
 * links into the workspace.
 */
export function WorkspaceCard({
  workspace,
  subscription,
  openServices,
  approvals,
  failed,
}: {
  workspace: WorkspaceRow;
  subscription: SubscriptionRow | null;
  openServices: ServiceId[];
  approvals: number;
  failed: number;
}) {
  const { lang } = useLang();
  const c = dashboardCopy;
  const services = (subscription?.services ?? []).map((id) => getService(id)).filter((s) => s !== undefined);
  const accent = { "--accent": services[0]?.accent.base ?? "var(--color-ink)" } as CSSProperties;
  const sector = sectorLabel(workspace.sector);
  const base = `/workspace/${workspace.id}`;
  const status = subscription ? (subscription.status === "pending" ? workspaceCopy.overview.pending[lang] : workspaceCopy.overview.status[subscription.status][lang]) : null;

  return (
    <article style={accent} className="card-link h-full gap-3 py-7 pr-2" data-workspace-card>
      <p className="eyebrow">
        {c.created[lang]} <LDate iso={workspace.created_at} />
      </p>
      <h3 className="display-3">
        <Link href={base} className="after:absolute after:inset-0 after:rounded-sm focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink">
          {workspace.brand_name ?? workspaceCopy.unnamed[lang]}
        </Link>
      </h3>
      {sector ? <p className="text-stone">{sector[lang]}</p> : null}
      <div className="mt-1 text-[0.95rem]">
        {subscription ? (
          <>
            <p>{planLabel(subscription.plan_id)[lang]}</p>
            <p className="mt-1 text-[0.85rem] text-stone" data-plan-status={subscription.status}>
              {status}
            </p>
          </>
        ) : (
          <p className="text-stone">{c.noPlan[lang]}</p>
        )}
      </div>
      {services.length ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.85rem] text-ink/75">
          {services.map((s) => (
            <li key={s.id} className={`flex items-center gap-1.5 ${openServices.includes(s.id) ? "" : "opacity-60"}`}>
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: s.accent.base }} />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-[0.9rem]" data-approvals={approvals}>
        {approvals > 0 ? (
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full bg-ink px-2 py-px text-[0.75rem] text-ivory tabular-nums">{approvals}</span>
            {c.pendingApprovals[lang]}
          </span>
        ) : (
          <span className="text-stone">{c.noPending[lang]}</span>
        )}
        {failed > 0 ? (
          <span className="text-[#9a3b2e]">
            {" · "}
            {failed} {c.failedTasks[lang]}
          </span>
        ) : null}
      </p>
      <nav aria-label={c.quickLabel[lang]} className="pointer-events-none relative z-10 mt-auto pt-3">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[0.92rem]">
          {(
            [
              ["assistant", `${base}/assistant`],
              ["approvals", `${base}/approvals`],
              ["deliverables", `${base}/deliverables`],
              ["plan", `${base}/plan`],
            ] as const
          ).map(([key, href]) => (
            <li key={key}>
              <Link href={href} className="text-link pointer-events-auto py-1">
                {c.quick[key][lang]}
              </Link>
            </li>
          ))}
          <li aria-hidden className="ml-auto flex items-center gap-2 py-1">
            {c.open[lang]}
            <span className="card-arrow">→</span>
          </li>
        </ul>
      </nav>
    </article>
  );
}
