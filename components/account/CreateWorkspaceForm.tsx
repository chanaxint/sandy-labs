"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { createWorkspaceAction } from "@/app/(account)/dashboard/actions";
import { Field } from "@/components/account/AuthForms";
import { accountCopy, actionErrors, dashboardCopy } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";

function Submit() {
  const { pending } = useFormStatus();
  const { lang } = useLang();
  return (
    <button type="submit" disabled={pending} className="btn btn-solid justify-center disabled:opacity-60">
      {pending ? accountCopy.saving[lang] : dashboardCopy.create.submit[lang]}
    </button>
  );
}

/** A new, empty brand workspace: its name (or a wish for one) and, if known, its industry. */
export function CreateWorkspaceForm() {
  const { lang } = useLang();
  const c = dashboardCopy.create;
  const [state, action] = useActionState(createWorkspaceAction, {});
  const [needsName, setNeedsName] = useState(false);
  return (
    <form action={action} className="grid gap-5">
      <Field id="brandName" label={c.name[lang]} maxLength={120} disabled={needsName} required={!needsName} autoComplete="off" />
      <label className="flex items-start gap-3 text-[0.95rem]">
        <input type="checkbox" name="needsName" checked={needsName} onChange={(e) => setNeedsName(e.target.checked)} className="mt-1 size-4 accent-ink" />
        <span>{c.needsName[lang]}</span>
      </label>
      <Field id="sector" label={c.sector[lang]} maxLength={120} autoComplete="off" />
      <p role="alert" aria-live="polite" className="min-h-[1.5rem] text-[0.95rem] text-[#9a3b2e]">
        {state.error ? actionErrors[state.error][lang] : null}
      </p>
      <div>
        <Submit />
      </div>
    </form>
  );
}
