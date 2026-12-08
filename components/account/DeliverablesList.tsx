"use client";

import { LDate } from "@/components/account/T";
import { workspaceCopy } from "@/lib/account/copy";
import type { DeliverableRow } from "@/lib/db/types";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

export type DeliverableItem = Pick<DeliverableRow, "id" | "kind" | "title" | "content" | "status" | "created_at"> & { service_id: ServiceId | null };

/** The text of a deliverable: `content.body` as the approval saved it, or its JSON. */
function bodyOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (content && typeof content === "object" && !Array.isArray(content) && typeof (content as { body?: unknown }).body === "string") {
    return (content as { body: string }).body;
  }
  return content == null ? "" : JSON.stringify(content, null, 2);
}

/** Approved deliverables, newest first; each opens in place to be read in full. */
export function DeliverablesList({ deliverables, withHeader = false, empty }: { deliverables: DeliverableItem[]; withHeader?: boolean; empty?: string }) {
  const { lang } = useLang();
  const c = workspaceCopy.deliverables;
  return (
    <div>
      {withHeader ? (
        <>
          <p className="eyebrow">{c.eyebrow[lang]}</p>
          <h2 className="display-3 mt-4 max-w-[34rem]">{c.title[lang]}</h2>
          <p className="mt-4 mb-10 max-w-[40rem] leading-relaxed text-ink/75">{c.lede[lang]}</p>
        </>
      ) : null}
      {deliverables.length ? (
        <ul className="border-t border-line" data-deliverables>
          {deliverables.map((d) => {
            const service = d.service_id ? getService(d.service_id) : undefined;
            const body = bodyOf(d.content);
            return (
              <li key={d.id} className="border-b border-line">
                <details className="group py-5">
                  <summary className="flex cursor-pointer list-none flex-wrap items-baseline justify-between gap-x-6 gap-y-2 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 text-[0.8rem] tracking-wide text-stone">
                        {service ? (
                          <>
                            <span aria-hidden className="size-2 rounded-full" style={{ background: service.accent.base }} />
                            <span>{service.name}</span>
                            <span aria-hidden>·</span>
                          </>
                        ) : null}
                        <span>{d.kind}</span>
                        <span aria-hidden>·</span>
                        <LDate iso={d.created_at} />
                      </span>
                      <span className="mt-1 block font-serif text-[1.3rem] leading-snug break-words">{d.title}</span>
                    </span>
                    <span className="flex items-center gap-3 text-[0.85rem] text-stone">
                      <span className="rounded-full border border-line px-3 py-1">{c.status[d.status][lang]}</span>
                      <span aria-hidden className="transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none">
                        +
                      </span>
                      <span className="sr-only">{c.open[lang]}</span>
                    </span>
                  </summary>
                  {body ? <p className="mt-4 max-w-[46rem] leading-relaxed whitespace-pre-line text-ink/85">{body}</p> : null}
                </details>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-line pt-5 text-stone">{empty ?? c.empty[lang]}</p>
      )}
    </div>
  );
}
