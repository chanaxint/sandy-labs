"use client";

import { BriefBox } from "@/components/account/BriefBox";
import { ProposalList, type PendingProposal } from "@/components/account/ProposalList";
import { LDate } from "@/components/account/T";
import { workspaceCopy } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";

export type ThreadMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };
export type { PendingProposal };

/**
 * "Brief your team": the customer writes as they would to an agency; Sandy routes it,
 * the thread keeps what was said, and proposals wait here for approval. Every state the
 * assistant can be in (not connected, a limit, a service outside the plan, an error) is
 * said plainly (BriefBox).
 */
export function AssistantPanel({ workspaceId, messages, proposals }: { workspaceId: string; messages: ThreadMessage[]; proposals: PendingProposal[] }) {
  const { lang } = useLang();
  const c = workspaceCopy.assistant;

  return (
    <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-7">
        <p className="eyebrow">{c.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4 max-w-[34rem]">{c.title[lang]}</h2>
        <p className="mt-4 max-w-[38rem] leading-relaxed text-ink/75">{c.lede[lang]}</p>

        <div className="mt-8">
          <BriefBox workspaceId={workspaceId} />
        </div>

        <section aria-labelledby="thread-title" className="mt-14">
          <h3 id="thread-title" className="eyebrow">
            {c.thread[lang]}
          </h3>
          {messages.length ? (
            <ol className="mt-5 grid gap-0 border-t border-line">
              {messages.map((m) => (
                <li key={m.id} className="grid gap-2 border-b border-line py-5 sm:grid-cols-[7rem_1fr] sm:gap-6">
                  <p className="text-[0.8rem] tracking-wide text-stone">
                    <span className="block font-medium text-ink/80">{m.role === "user" ? c.you[lang] : c.sandy[lang]}</span>
                    <LDate iso={m.created_at} time />
                  </p>
                  <p className={`whitespace-pre-line ${m.role === "assistant" ? "font-serif text-[1.2rem] leading-snug" : "leading-relaxed text-ink/85"}`}>{m.content}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-5 border-t border-line pt-5 text-stone">{c.empty[lang]}</p>
          )}
        </section>
      </div>

      <aside aria-labelledby="proposals-title" className="lg:col-span-5">
        <h3 id="proposals-title" className="eyebrow">
          {c.proposals[lang]}
        </h3>
        <p className="mt-3 text-[0.9rem] leading-relaxed text-stone">{c.approveNote[lang]}</p>
        <ProposalList workspaceId={workspaceId} proposals={proposals} empty={c.noProposals[lang]} />
      </aside>
    </div>
  );
}
