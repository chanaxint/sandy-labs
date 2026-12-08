"use client";

import { ProposalList, type PendingProposal } from "@/components/account/ProposalList";
import { workspaceCopy } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";

/** The Approvals section: proposals from every team, approve or reject; actions are never executed. */
export function ApprovalsPanel({ workspaceId, proposals }: { workspaceId: string; proposals: PendingProposal[] }) {
  const { lang } = useLang();
  const c = workspaceCopy.approvals;
  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-4">
        <p className="eyebrow">{c.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4">{c.title[lang]}</h2>
        <p className="mt-4 leading-relaxed text-ink/75">{c.lede[lang]}</p>
        <p className="mt-5 text-[0.9rem] leading-relaxed text-stone">{c.actionsNote[lang]}</p>
      </div>
      <div className="lg:col-span-8 lg:-mt-5">
        <ProposalList workspaceId={workspaceId} proposals={proposals} empty={c.empty[lang]} />
      </div>
    </div>
  );
}
