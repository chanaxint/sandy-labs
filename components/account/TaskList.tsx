"use client";

import { LDate } from "@/components/account/T";
import { stepStatusCopy, taskStatusCopy, workspaceCopy } from "@/lib/account/copy";
import type { AgentStepRow, AgentTaskRow } from "@/lib/db/types";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

type Task = Pick<AgentTaskRow, "id" | "service_id" | "goal" | "status" | "created_at"> & {
  steps: Pick<AgentStepRow, "id" | "agent" | "status" | "created_at">[];
};

/** The team's tasks, newest first, each with its steps and their status. */
export function TaskList({ tasks }: { tasks: Task[] }) {
  const { lang } = useLang();
  const c = workspaceCopy.tasks;
  return (
    <div>
      <p className="eyebrow">{c.eyebrow[lang]}</p>
      <h2 className="display-3 mt-4 max-w-[34rem]">{c.title[lang]}</h2>
      <p className="mt-4 max-w-[40rem] leading-relaxed text-ink/75">{c.lede[lang]}</p>
      {tasks.length ? (
        <ol className="mt-10 border-t border-line">
          {tasks.map((t) => {
            const service = getService(t.service_id);
            return (
              <li key={t.id} className="grid gap-4 border-b border-line py-7 md:grid-cols-12 md:gap-8">
                <div className="md:col-span-7">
                  <p className="flex flex-wrap items-center gap-2 text-[0.8rem] tracking-wide text-stone">
                    {service ? <span aria-hidden className="size-2 rounded-full" style={{ background: service.accent.base }} /> : null}
                    <span>{service?.name ?? t.service_id}</span>
                    <span aria-hidden>·</span>
                    <LDate iso={t.created_at} />
                  </p>
                  <h3 className="mt-2 font-serif text-[1.35rem] leading-snug">{t.goal}</h3>
                  <p className="mt-3 inline-flex rounded-full border border-line px-3 py-1 text-[0.8rem]" data-task-status={t.status}>
                    {taskStatusCopy[t.status][lang]}
                  </p>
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
      ) : (
        <p className="mt-10 border-t border-line pt-5 text-stone">{c.empty[lang]}</p>
      )}
    </div>
  );
}
