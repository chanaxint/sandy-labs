"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { accountCopy, actionErrors, dashboardCopy, type ActionError } from "@/lib/account/copy";
import { draftHasContent, importedWorkspace, saveDraftToAccount } from "@/lib/account/draft";
import { useLang } from "@/lib/i18n/lang";
import { draftKey, loadDraft, planFor } from "@/lib/site/start";

const noop = () => () => undefined;
function readRaw() {
  try {
    return window.localStorage.getItem(draftKey);
  } catch {
    return null;
  }
}

/**
 * The start flow's answers saved on this device (lib/site/start.ts), offered for import
 * into a new workspace. Shown only when there is a draft with content that hasn't been
 * saved to an account yet; `highlight` when the visitor came here to do just that.
 */
export function DraftImport({ highlight }: { highlight: boolean }) {
  const { lang } = useLang();
  const router = useRouter();
  const raw = useSyncExternalStore(noop, readRaw, () => null);
  const draft = useMemo(() => (raw ? loadDraft() : null), [raw]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);
  const [savedTo, setSavedTo] = useState<string | null>(null);

  if (!draft || !draftHasContent(draft)) return null;
  const already = savedTo ?? importedWorkspace(draft);
  const c = dashboardCopy.import;
  const plan = planFor(draft.choice);

  const save = async () => {
    setBusy(true);
    setError(null);
    const result = await saveDraftToAccount(draft, lang);
    setBusy(false);
    if (result.ok) {
      setSavedTo(result.workspaceId);
      router.push(`/workspace/${result.workspaceId}`);
    } else setError((result.error in actionErrors ? result.error : "generic") as ActionError);
  };

  return (
    <section
      aria-labelledby="draft-import-title"
      data-draft-import
      className={`rounded-[1.25rem] border p-5 sm:p-8 ${highlight ? "border-ink/45 bg-beige/60" : "border-line bg-cream"}`}
    >
      <p className="eyebrow">{c.eyebrow[lang]}</p>
      <h2 id="draft-import-title" className="display-3 mt-4">
        {already ? c.done[lang] : c.title[lang]}
      </h2>
      <dl className="mt-5 grid gap-1 text-[0.95rem] sm:grid-cols-[8rem_1fr] sm:gap-x-4">
        <dt className="text-stone">{c.brand[lang]}</dt>
        <dd>{draft.brand.needsName || !draft.brand.name.trim() ? dashboardCopy.unnamed[lang] : draft.brand.name}</dd>
        {plan ? (
          <>
            <dt className="text-stone">{c.choice[lang]}</dt>
            <dd>{plan.name[lang]}</dd>
          </>
        ) : null}
      </dl>
      {already ? (
        <Link href={`/workspace/${already}`} className="btn btn-quiet mt-6">
          {c.openIt[lang]}
          <span aria-hidden>→</span>
        </Link>
      ) : (
        <>
          <p className="mt-5 max-w-[40rem] leading-relaxed text-ink/80">{c.lede[lang]}</p>
          <p role="alert" aria-live="polite" className="mt-3 min-h-[1.5rem] text-[0.95rem] text-[#9a3b2e]">
            {error ? actionErrors[error][lang] : null}
          </p>
          <button type="button" onClick={save} disabled={busy} className="btn btn-solid mt-3 disabled:opacity-60">
            {busy ? accountCopy.saving[lang] : c.submit[lang]}
          </button>
        </>
      )}
    </section>
  );
}
