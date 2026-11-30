"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LDate } from "@/components/account/T";
import { accountCopy, actionErrors, workspaceCopy, type ActionError } from "@/lib/account/copy";
import type { AssistantTurnResult } from "@/lib/agents/contracts";
import type { AgentName } from "@/lib/db/types";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

export type ThreadMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };
export type PendingProposal = { id: string; agent: AgentName; output: unknown; goal: string | null; created_at: string };

type Notice = { kind: Exclude<AssistantTurnResult["status"], "ok">; reply: string } | { kind: "failed"; error: ActionError };

function agentName(agent: AgentName) {
  return agent === "coordinator" ? "Sandy" : (getService(agent)?.name ?? agent);
}

/** A proposal's content for reading: its summary, items and decisions when it has that shape. */
function ProposalBody({ output }: { output: unknown }) {
  const o = output && typeof output === "object" && !Array.isArray(output) ? (output as Record<string, unknown>) : null;
  const summary = typeof o?.summary === "string" ? o.summary : null;
  const items = Array.isArray(o?.items) ? (o.items as { title?: unknown; content?: unknown }[]) : [];
  const decisions = Array.isArray(o?.decisions) ? (o.decisions as { title?: unknown; body?: unknown }[]) : [];
  if (!summary && !items.length) {
    return <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-ivory p-3 text-[0.8rem] whitespace-pre-wrap">{JSON.stringify(output, null, 2)}</pre>;
  }
  return (
    <div className="mt-3 grid gap-3 text-[0.95rem] leading-relaxed">
      {summary ? <p className="whitespace-pre-line">{summary}</p> : null}
      {items.length ? (
        <ul className="grid gap-2 border-l border-line pl-4">
          {items.map((i, n) => (
            <li key={n}>
              <span className="font-medium">{String(i.title ?? "")}</span>
              {i.content ? <span className="block whitespace-pre-line text-ink/75">{String(i.content)}</span> : null}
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
    </div>
  );
}

/**
 * "Brief your team": the customer writes as they would to an agency; Sandy routes it,
 * the thread keeps what was said, and proposals wait here for approval. Every state the
 * assistant can be in (not connected, a limit, a service outside the plan, an error) is
 * said plainly.
 */
export function AssistantPanel({ workspaceId, messages, proposals }: { workspaceId: string; messages: ThreadMessage[]; proposals: PendingProposal[] }) {
  const { lang } = useLang();
  const router = useRouter();
  const c = workspaceCopy.assistant;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [proposalError, setProposalError] = useState<{ id: string; text: string } | null>(null);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/assistant`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, lang }),
      });
      const body = (await res.json().catch(() => null)) as (AssistantTurnResult & { error?: ActionError }) | null;
      if (!res.ok || !body?.status) setNotice({ kind: "failed", error: body?.error && body.error in actionErrors ? body.error : "generic" });
      else if (body.status === "ok") setText("");
      else setNotice({ kind: body.status, reply: body.reply });
      router.refresh();
    } catch {
      setNotice({ kind: "failed", error: "generic" });
    } finally {
      setBusy(false);
    }
  };

  const decide = async (stepId: string, approve: boolean) => {
    setDeciding(stepId);
    setProposalError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/steps/${stepId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ approve, lang }),
      });
      const body = (await res.json().catch(() => null)) as { status?: string; reply?: string; error?: ActionError } | null;
      if (!res.ok || body?.status !== "ok") {
        const fallback = actionErrors[body?.error && body.error in actionErrors ? body.error : "generic"][lang];
        setProposalError({ id: stepId, text: body?.reply || fallback });
      }
      router.refresh();
    } catch {
      setProposalError({ id: stepId, text: actionErrors.generic[lang] });
    } finally {
      setDeciding(null);
    }
  };

  return (
    <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-7">
        <p className="eyebrow">{c.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4 max-w-[34rem]">{c.title[lang]}</h2>
        <p className="mt-4 max-w-[38rem] leading-relaxed text-ink/75">{c.lede[lang]}</p>

        <form onSubmit={send} className="mt-8 grid gap-3">
          <label htmlFor="brief" className="text-[0.9rem] text-ink/80">
            {c.label[lang]}
          </label>
          <textarea
            id="brief"
            name="brief"
            rows={5}
            maxLength={4000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={c.placeholder[lang]}
            className="field min-h-[9rem]"
            data-lenis-prevent
          />
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy || !text.trim()} className="btn btn-solid disabled:opacity-50">
              {busy ? accountCopy.sending[lang] : c.send[lang]}
            </button>
          </div>
          <div aria-live="polite">
            {notice ? (
              <div role="status" data-assistant-state={notice.kind} className="mt-2 rounded-[1rem] border border-line bg-cream p-4">
                <p className="eyebrow">{notice.kind === "failed" ? c.states.error[lang] : c.states[notice.kind][lang]}</p>
                <p className="mt-2 leading-relaxed whitespace-pre-line">{notice.kind === "failed" ? actionErrors[notice.error][lang] : notice.reply || actionErrors.admin_missing[lang]}</p>
                {notice.kind === "service_not_included" ? (
                  <Link href={`/workspace/${workspaceId}/plan`} className="text-link mt-3 inline-block">
                    {c.addService[lang]} →
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </form>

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
        {proposals.length ? (
          <ul className="mt-5 grid gap-4">
            {proposals.map((p) => (
              <li key={p.id} className="rounded-[1.25rem] border border-line bg-cream p-5">
                <p className="eyebrow">
                  {c.from[lang]} {agentName(p.agent)} · <LDate iso={p.created_at} />
                </p>
                {p.goal ? <p className="mt-3 font-serif text-[1.25rem] leading-snug">{p.goal}</p> : null}
                <ProposalBody output={p.output} />
                {proposalError?.id === p.id ? (
                  <p role="alert" className="mt-3 text-[0.9rem] text-[#9a3b2e]">
                    {proposalError.text}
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
          <p className="mt-5 border-t border-line pt-5 text-stone">{c.noProposals[lang]}</p>
        )}
      </aside>
    </div>
  );
}
