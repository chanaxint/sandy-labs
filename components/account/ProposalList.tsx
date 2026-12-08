"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LDate } from "@/components/account/T";
import { actionErrors, clientError, workspaceCopy } from "@/lib/account/copy";
import type { AgentName } from "@/lib/db/types";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

export type PendingProposal = { id: string; agent: AgentName; output: unknown; goal: string | null; created_at: string };

export function agentName(agent: AgentName) {
  return agent === "coordinator" ? "Sandy" : (getService(agent)?.name ?? agent);
}

type Item = { title?: unknown; content?: unknown; kind?: unknown };
type Action = { title?: unknown; details?: unknown; kind?: unknown };

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** A proposal's content for reading: summary, items, decisions, open questions, and the customer's own steps. */
export function ProposalBody({ output }: { output: unknown }) {
  const { lang } = useLang();
  const c = workspaceCopy.approvals;
  const o = asRecord(output);
  const summary = typeof o?.summary === "string" ? o.summary : null;
  const items = Array.isArray(o?.items) ? (o.items as Item[]) : [];
  const decisions = Array.isArray(o?.decisions) ? (o.decisions as { title?: unknown }[]) : [];
  const questions = Array.isArray(o?.questions) ? (o.questions as unknown[]).filter((q): q is string => typeof q === "string") : [];
  const actions = Array.isArray(o?.actions) ? (o.actions as Action[]) : [];
  if (!summary && !items.length) {
    return <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-ivory p-3 text-[0.8rem] whitespace-pre-wrap">{JSON.stringify(output, null, 2)}</pre>;
  }
  return (
    <div className="mt-3 grid gap-4 text-[0.95rem] leading-relaxed">
      {summary ? <p className="whitespace-pre-line">{summary}</p> : null}
      {items.length ? (
        <ul className="grid gap-3 border-l border-line pl-4">
          {items.map((i, n) => (
            <li key={n}>
              <span className="font-medium">{String(i.title ?? "")}</span>
              {i.kind ? <span className="ml-2 text-[0.78rem] tracking-wide text-stone uppercase">{String(i.kind)}</span> : null}
              {i.content ? <span className="mt-1 block whitespace-pre-line text-ink/75">{String(i.content)}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {decisions.length ? (
        <ul className="grid gap-1 text-[0.9rem] text-ink/75">
          {decisions.map((d, n) => (
            <li key={n}>— {String(d.title ?? "")}</li>
          ))}
        </ul>
      ) : null}
      {questions.length ? (
        <div>
          <p className="text-[0.8rem] tracking-wide text-stone">{c.questions[lang]}</p>
          <ul className="mt-1 grid gap-1 text-[0.92rem]">
            {questions.map((q, n) => (
              <li key={n}>? {q}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {actions.length ? (
        <div className="rounded-[0.9rem] border border-dashed border-ink/25 p-4" data-proposal-actions>
          <p className="text-[0.85rem] font-medium">{c.actionsTitle[lang]}</p>
          <ol className="mt-2 grid list-decimal gap-2 pl-5 text-[0.92rem]">
            {actions.map((a, n) => (
              <li key={n}>
                <span className="font-medium">{String(a.title ?? "")}</span>
                {a.details ? <span className="block text-ink/70">{String(a.details)}</span> : null}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[0.82rem] leading-relaxed text-stone">{c.actionsNote[lang]}</p>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Proposals awaiting approval, each with Approve / Reject. Approving saves the decisions and
 * deliverables (lib/agents approveStep); the reply, which lists the steps left for the
 * customer, is shown once the card is gone. Nothing is ever executed from here.
 */
export function ProposalList({ workspaceId, proposals, empty, showAgent = true }: { workspaceId: string; proposals: PendingProposal[]; empty: string; showAgent?: boolean }) {
  const { lang } = useLang();
  const router = useRouter();
  const c = workspaceCopy.assistant;
  const [deciding, setDeciding] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [done, setDone] = useState<{ approved: boolean; reply: string | null } | null>(null);

  const decide = async (stepId: string, approve: boolean) => {
    setDeciding(stepId);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/steps/${stepId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ approve, lang }),
      });
      const body = (await res.json().catch(() => null)) as { status?: string; reply?: string; error?: string } | null;
      if (!res.ok || body?.status !== "ok") setError({ id: stepId, text: body?.reply || actionErrors[clientError(body?.error)][lang] });
      else setDone({ approved: approve, reply: body.reply ?? null });
      router.refresh();
    } catch {
      setError({ id: stepId, text: actionErrors.generic[lang] });
    } finally {
      setDeciding(null);
    }
  };

  return (
    <div>
      <div aria-live="polite">
        {done ? (
          <div role="status" className="mt-5 rounded-[1rem] border border-line bg-ivory p-4 text-[0.95rem]">
            <p className="font-medium">{done.approved ? workspaceCopy.approvals.decided[lang] : workspaceCopy.approvals.rejected[lang]}</p>
            {done.reply ? <p className="mt-2 leading-relaxed whitespace-pre-line text-ink/80">{done.reply}</p> : null}
          </div>
        ) : null}
      </div>
      {proposals.length ? (
        <ul className="mt-5 grid gap-4">
          {proposals.map((p) => (
            <li key={p.id} className="rounded-[1.25rem] border border-line bg-cream p-5 sm:p-6" data-proposal>
              <p className="eyebrow">
                {showAgent ? (
                  <>
                    {c.from[lang]} {agentName(p.agent)} ·{" "}
                  </>
                ) : null}
                <LDate iso={p.created_at} />
              </p>
              {p.goal ? <p className="mt-3 font-serif text-[1.25rem] leading-snug">{p.goal}</p> : null}
              <ProposalBody output={p.output} />
              {error?.id === p.id ? (
                <p role="alert" className="mt-3 text-[0.9rem] text-[#9a3b2e]">
                  {error.text}
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" onClick={() => decide(p.id, true)} disabled={deciding !== null} className="btn btn-solid disabled:opacity-50">
                  {c.approve[lang]}
                </button>
                <button type="button" onClick={() => decide(p.id, false)} disabled={deciding !== null} className="btn btn-quiet disabled:opacity-50">
                  {c.reject[lang]}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 border-t border-line pt-5 text-stone">{empty}</p>
      )}
    </div>
  );
}
