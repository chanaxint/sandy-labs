"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { addMemoryAction, updateMemoryAction, type ActionState } from "@/app/(account)/workspace/actions";
import { LDate } from "@/components/account/T";
import { accountCopy, actionErrors, customerKinds, memoryKinds, workspaceCopy } from "@/lib/account/copy";
import type { BrandMemoryRow, MemoryKind } from "@/lib/db/types";
import { useLang } from "@/lib/i18n/lang";

type Entry = Pick<BrandMemoryRow, "id" | "kind" | "title" | "body" | "source" | "approved_at" | "created_at">;

function Save() {
  const { pending } = useFormStatus();
  const { lang } = useLang();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid disabled:opacity-60">
      {pending ? accountCopy.saving[lang] : workspaceCopy.memory.save[lang]}
    </button>
  );
}

/** Kind, title and body: the same fields to add an entry or edit one of the customer's own. */
function EntryForm({ action, entry, idPrefix, onDone, onCancel }: { action: (prev: ActionState, form: FormData) => Promise<ActionState>; entry?: Entry; idPrefix: string; onDone?: () => void; onCancel?: () => void }) {
  const { lang } = useLang();
  const c = workspaceCopy.memory;
  const [state, formAction] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.ok) return;
    if (!entry) form.current?.reset();
    onDone?.();
  }, [state, entry, onDone]);
  return (
    <form ref={form} action={formAction} className="grid gap-4">
      <div className="grid gap-2">
        <label htmlFor={`${idPrefix}-kind`} className="text-[0.9rem] text-ink/80">
          {c.kind[lang]}
        </label>
        <select id={`${idPrefix}-kind`} name="kind" defaultValue={entry?.kind ?? "note"} className="field">
          {memoryKinds
            .filter((k) => customerKinds.includes(k.id))
            .map((k) => (
              <option key={k.id} value={k.id}>
                {k.label[lang]}
              </option>
            ))}
        </select>
      </div>
      <div className="grid gap-2">
        <label htmlFor={`${idPrefix}-title`} className="text-[0.9rem] text-ink/80">
          {c.entryTitle[lang]}
        </label>
        <input id={`${idPrefix}-title`} name="title" required maxLength={160} defaultValue={entry?.title} className="field" />
      </div>
      <div className="grid gap-2">
        <label htmlFor={`${idPrefix}-body`} className="text-[0.9rem] text-ink/80">
          {c.body[lang]}
        </label>
        <textarea id={`${idPrefix}-body`} name="body" required rows={4} maxLength={8000} defaultValue={entry?.body} className="field" data-lenis-prevent />
      </div>
      <p role="alert" aria-live="polite" className="min-h-[1.25rem] text-[0.9rem] text-[#9a3b2e]">
        {state.error ? actionErrors[state.error][lang] : null}
      </p>
      <div className="flex flex-wrap gap-3">
        <Save />
        {onCancel ? (
          <button type="button" onClick={onCancel} className="btn btn-quiet">
            {c.cancel[lang]}
          </button>
        ) : null}
      </div>
    </form>
  );
}

function EntryItem({ workspaceId, entry }: { workspaceId: string; entry: Entry }) {
  const { lang } = useLang();
  const c = workspaceCopy.memory;
  const [editing, setEditing] = useState(false);
  const editable = entry.source === "customer";
  if (editing) {
    return (
      <li className="border-t border-line py-6">
        <EntryForm action={updateMemoryAction.bind(null, workspaceId, entry.id)} entry={entry} idPrefix={`edit-${entry.id}`} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className="grid gap-2 border-t border-line py-6">
      <p className="text-[0.8rem] tracking-wide text-stone">
        {c.sources[entry.source][lang]} · <LDate iso={entry.created_at} />
        {entry.source === "agent" ? (
          <>
            {" · "}
            {entry.approved_at ? (
              <>
                {c.approvedOn[lang]} <LDate iso={entry.approved_at} />
              </>
            ) : (
              c.notApproved[lang]
            )}
          </>
        ) : null}
      </p>
      <h4 className="font-serif text-[1.35rem] leading-snug">{entry.title}</h4>
      <p className="max-w-[44rem] leading-relaxed whitespace-pre-line text-ink/80">{entry.body}</p>
      {editable ? (
        <button type="button" onClick={() => setEditing(true)} className="text-link justify-self-start text-[0.9rem]">
          {c.edit[lang]}
        </button>
      ) : null}
    </li>
  );
}

/** Brand memory by kind; the customer adds and edits their own entries, the team's are shown with their approval. */
export function MemoryBoard({ workspaceId, entries }: { workspaceId: string; entries: Entry[] }) {
  const { lang } = useLang();
  const c = workspaceCopy.memory;
  const byKind = new Map<MemoryKind, Entry[]>();
  for (const e of entries) byKind.set(e.kind, [...(byKind.get(e.kind) ?? []), e]);

  return (
    <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-7">
        <p className="eyebrow">{c.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4 max-w-[34rem]">{c.title[lang]}</h2>
        <p className="mt-4 max-w-[38rem] leading-relaxed text-ink/75">{c.lede[lang]}</p>
        {entries.length ? (
          <div className="mt-10 grid gap-12">
            {memoryKinds
              .filter((k) => byKind.has(k.id))
              .map((k) => (
                <section key={k.id} aria-labelledby={`kind-${k.id}`}>
                  <h3 id={`kind-${k.id}`} className="eyebrow">
                    {k.label[lang]} <span className="text-stone/70">· {byKind.get(k.id)!.length}</span>
                  </h3>
                  <ul className="mt-3">
                    {byKind.get(k.id)!.map((e) => (
                      <EntryItem key={e.id} workspaceId={workspaceId} entry={e} />
                    ))}
                  </ul>
                </section>
              ))}
          </div>
        ) : (
          <p className="mt-10 border-t border-line pt-5 text-stone">{c.empty[lang]}</p>
        )}
      </div>
      <aside aria-labelledby="memory-add-title" className="lg:col-span-5">
        <div className="rounded-[1.25rem] border border-line bg-cream p-5 sm:p-7 lg:sticky lg:top-28">
          <h3 id="memory-add-title" className="font-serif text-[1.5rem]">
            {c.add[lang]}
          </h3>
          <div className="mt-5">
            <EntryForm action={addMemoryAction.bind(null, workspaceId)} idPrefix="new-memory" />
          </div>
        </div>
      </aside>
    </div>
  );
}
