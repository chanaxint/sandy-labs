"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { BriefBox } from "@/components/account/BriefBox";
import { DeliverablesList, type DeliverableItem } from "@/components/account/DeliverablesList";
import { ProposalList, type PendingProposal } from "@/components/account/ProposalList";
import { TaskRows, type TaskItem } from "@/components/account/TaskList";
import { workspaceCopy } from "@/lib/account/copy";
import { bundles } from "@/lib/ecosystem/plans";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

/**
 * included: an active/trialing plan covers it; preview: a pending plan covers it and is
 * opened during launch; closed: a pending plan covers it but previews are off on this
 * server; none: the plan doesn't include it (or there is no plan).
 */
export type ServiceAccess = "included" | "preview" | "closed" | "none";

/** One team's page in the workspace. */
export function ServiceWorkspace({
  workspaceId,
  serviceId,
  access,
  tasks,
  proposals,
  deliverables,
}: {
  workspaceId: string;
  serviceId: ServiceId;
  access: ServiceAccess;
  tasks: TaskItem[];
  proposals: PendingProposal[];
  deliverables: DeliverableItem[];
}) {
  const { lang } = useLang();
  const s = getService(serviceId)!;
  const c = workspaceCopy.service;
  const open = access === "included" || access === "preview";
  const inBundles = bundles.filter((b) => b.services.includes(serviceId));
  const planHref = `/workspace/${workspaceId}/plan`;

  return (
    <div style={{ "--accent": s.accent.base } as CSSProperties} data-service-workspace={serviceId} data-service-access={access}>
      <header className="grid gap-6 md:grid-cols-12 md:items-end">
        <div className="md:col-span-8">
          <p className="eyebrow flex items-center gap-3">
            <span aria-hidden className="size-2 rounded-full bg-[var(--accent)]" />
            <span>
              {c.eyebrow[lang]} · {s.index}
            </span>
          </p>
          <h2 className="display-2 mt-4">{s.name}</h2>
          <p className="lede mt-4 max-w-[40rem]">{s.tagline[lang]}</p>
        </div>
        <div className="md:col-span-4 md:text-right">
          <p
            className={`inline-flex rounded-full border px-3 py-1 text-[0.8rem] tracking-wide ${open ? "border-ink/30" : "border-[#9a3b2e]/40 text-[#9a3b2e]"}`}
            data-access-state={access}
          >
            {access === "included" ? c.inPlan[lang] : access === "preview" ? c.preview[lang] : access === "closed" ? workspaceCopy.overview.pending[lang] : c.notInPlan[lang]}
          </p>
        </div>
      </header>

      <div className="mt-12 grid gap-14 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <section aria-labelledby="service-covers">
            <h3 id="service-covers" className="eyebrow">
              {c.covers[lang]}
            </h3>
            <p className="mt-4 max-w-[40rem] leading-relaxed text-ink/80">{s.summary[lang]}</p>
            <ul className="mt-6 grid gap-x-8 border-t border-line sm:grid-cols-2">
              {s.categories.map((cat) => (
                <li key={cat.id} className="border-b border-line py-4">
                  <p className="font-serif text-[1.15rem] leading-snug">{cat.name[lang]}</p>
                  <p className="mt-1 text-[0.9rem] leading-relaxed text-stone">{cat.note[lang]}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[0.88rem] text-stone">{s.platformModule[lang]}.</p>
          </section>

          <section aria-labelledby="service-brief" className="mt-14">
            <h3 id="service-brief" className="font-serif text-[1.6rem] leading-tight">
              {c.briefTitle[lang]}
            </h3>
            {open ? (
              <>
                <p className="mt-3 max-w-[38rem] text-[0.95rem] leading-relaxed text-ink/75">{c.briefLede[lang]}</p>
                <div className="mt-6">
                  <BriefBox workspaceId={workspaceId} serviceId={serviceId} idPrefix={`brief-${serviceId}`} showReply />
                </div>
                <Link href={`/workspace/${workspaceId}/assistant`} className="text-link mt-4 inline-block text-[0.92rem]">
                  {c.thread[lang]} →
                </Link>
              </>
            ) : (
              <div className="mt-5 rounded-[1.25rem] border border-line bg-cream p-5 sm:p-7" data-not-in-plan>
                <p className="leading-relaxed">{access === "closed" ? workspaceCopy.planManage.accessClosed[lang] : c.notInPlanLede[lang]}</p>
                {access === "none" ? (
                  <p className="mt-3 text-[0.95rem] text-ink/80">
                    {inBundles.length ? (
                      <>
                        {c.includedIn[lang]} {inBundles.map((b) => b.name[lang]).join(", ")}.
                      </>
                    ) : (
                      c.onItsOwn[lang]
                    )}
                  </p>
                ) : null}
                <Link href={planHref} className="btn btn-solid mt-5">
                  {c.changePlan[lang]}
                  <span aria-hidden>→</span>
                </Link>
              </div>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-12 lg:col-span-5">
          <section aria-labelledby="service-proposals">
            <h3 id="service-proposals" className="eyebrow">
              {c.proposals[lang]}
            </h3>
            <ProposalList workspaceId={workspaceId} proposals={proposals} empty={c.noProposals[lang]} showAgent={false} />
          </section>
          <section aria-labelledby="service-deliverables">
            <h3 id="service-deliverables" className="eyebrow mb-5">
              {c.deliverables[lang]}
            </h3>
            <DeliverablesList deliverables={deliverables} empty={c.noDeliverables[lang]} />
          </section>
        </aside>
      </div>

      <section aria-labelledby="service-tasks" className="mt-16">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <h3 id="service-tasks" className="eyebrow">
            {c.tasks[lang]}
          </h3>
          <Link href={`/workspace/${workspaceId}/tasks`} className="text-link text-[0.92rem]">
            {c.allTasks[lang]} →
          </Link>
        </div>
        {tasks.length ? <TaskRows workspaceId={workspaceId} tasks={tasks} showService={false} /> : <p className="border-t border-line pt-5 text-stone">{c.noTasks[lang]}</p>}
      </section>
    </div>
  );
}
