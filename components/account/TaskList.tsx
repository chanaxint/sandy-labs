"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LDate } from "@/components/account/T";
import { actionErrors, clientError, stepStatusCopy, taskStatusCopy, workspaceCopy } from "@/lib/account/copy";
import type { AssistantTurnResult } from "@/lib/agents/contracts";
import type { AgentStepRow, AgentTaskRow } from "@/lib/db/types";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

export type TaskItem = Pick<AgentTaskRow, "id" | "service_id" | "goal" | "status" | "created_at"> & {
  steps: Pick<AgentStepRow, "id" | "agent" | "status" | "created_at">[];
};

type RetryNotice = { taskId: string; state: AssistantTurnResult["status"] | "failed"; text: string };

/** "Try again" on a failed task: POST …/tasks/[taskId]/retry; every answer is shown as it is. */
function useRetry(workspaceId: string) {
  const { lang } = useLang();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<RetryNotice | null>(null);
  const c = workspaceCopy.assistant.states;

  const retry = async (taskId: string) => {
    setBusy(taskId);
    setNotice(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/retry`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang }),
      });
      const body = (await res.json().catch(() => null)) as (AssistantTurnResult & { error?: string }) | null;
      if (!res.ok || !body?.status) setNotice({ taskId, state: "failed", text: actionErrors[clientError(body?.error)][lang] });
      else if (body.status === "ok") setNotice({ taskId, state: "ok", text: body.reply || workspaceCopy.tasks.retried[lang] });
      else setNotice({ taskId, state: body.status, text: body.reply || (body.status === "not_configured" ? actionErrors.admin_missing[lang] : c[body.status][lang]) });
      router.refresh();
    } catch {
      setNotice({ taskId, state: "failed", text: actionErrors.generic[lang] });
    } finally {
      setBusy(null);
    }
  };
  return { busy, notice, retry };
}

/** Tasks, newest first, each with its steps and their status; failed ones can be tried again. */
export function TaskRows({ workspaceId, tasks, showService = true }: { workspaceId: string; tasks: TaskItem[]; showService?: boolean }) {
  const { lang } = useLang();
  const c = workspaceCopy.tasks;
  const { busy, notice, retry } = useRetry(workspaceId);
  return (
    <ol className="border-t border-line">
      {tasks.map((t) => {
        const service = getService(t.service_id);
        const mine = notice?.taskId === t.id ? notice : null;
        return (
          <li key={t.id} className="grid gap-4 border-b border-line py-7 md:grid-cols-12 md:gap-8" data-task={t.id}>
            <div className="md:col-span-7">
              <p className="flex flex-wrap items-center gap-2 text-[0.8rem] tracking-wide text-stone">
                {showService && service ? (
                  <>
                    <span aria-hidden className="size-2 rounded-full" style={{ background: service.accent.base }} />
                    <span>{service.name}</span>
                    <span aria-hidden>·</span>
                  </>
                ) : null}
                <LDate iso={t.created_at} />
              </p>
              <h3 className="mt-2 font-serif text-[1.35rem] leading-snug break-words">{t.goal}</h3>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <p className={`inline-flex rounded-full border px-3 py-1 text-[0.8rem] ${t.status === "failed" ? "border-[#9a3b2e]/40 text-[#9a3b2e]" : "border-line"}`} data-task-status={t.status}>
                  {taskStatusCopy[t.status][lang]}
                </p>
                {t.status === "failed" ? (
                  <button type="button" onClick={() => retry(t.id)} disabled={busy !== null} className="inline-flex items-center rounded-full border border-ink/30 px-4 py-1.5 text-[0.9rem] transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50" data-task-retry>
                    {busy === t.id ? c.retrying[lang] : c.retry[lang]}
                  </button>
                ) : null}
              </div>
              {t.status === "failed" && !mine ? <p className="mt-2 max-w-[32rem] text-[0.82rem] leading-relaxed text-stone">{c.retryNote[lang]}</p> : null}
              <div aria-live="polite">
                {mine ? (
                  <div role="status" data-retry-state={mine.state} className="mt-3 max-w-[36rem] rounded-[1rem] border border-line bg-cream p-4 text-[0.95rem]">
                    <p className="leading-relaxed whitespace-pre-line">{mine.text}</p>
                    {mine.state === "service_not_included" ? (
                      <Link href={`/workspace/${workspaceId}/plan`} className="text-link mt-2 inline-block">
                        {workspaceCopy.assistant.addService[lang]} →
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            {t.steps.length ? (
              <div className="md:col-span-5">
                <p className="eyebrow">{c.steps[lang]}</p>
                <ol className="mt-3 grid gap-2 text-[0.92rem]">
                  {t.steps.map((s) => (
                    <li key={s.id} className="flex flex-wrap justify-between gap-2 border-t border-line pt-2">
                      <span>{s.agent === "coordinator" ? c.coordinator[lang] : (getService(s.agent)?.name ?? s.agent)}</span>
                      <span className="text-stone">{stepStatusCopy[s.status][lang]}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** The Tasks section: what the team is working on. */
export function TaskList({ workspaceId, tasks }: { workspaceId: string; tasks: TaskItem[] }) {
  const { lang } = useLang();
  const c = workspaceCopy.tasks;
  return (
    <div>
      <p className="eyebrow">{c.eyebrow[lang]}</p>
      <h2 className="display-3 mt-4 max-w-[34rem]">{c.title[lang]}</h2>
      <p className="mt-4 max-w-[40rem] leading-relaxed text-ink/75">{c.lede[lang]}</p>
      <div className="mt-10">{tasks.length ? <TaskRows workspaceId={workspaceId} tasks={tasks} /> : <p className="border-t border-line pt-5 text-stone">{c.empty[lang]}</p>}</div>
    </div>
  );
}
