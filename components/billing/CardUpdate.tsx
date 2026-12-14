"use client";

import Link from "next/link";
import { useState } from "react";
import { actionErrors, clientError } from "@/lib/account/copy";
import { billingCopy as c } from "@/lib/billing/copy";
import { useLang } from "@/lib/i18n/lang";
import { IyzicoForm } from "./IyzicoForm";

/**
 * Changing the subscription's card: iyzico's card-update form, opened on request. iyzico sends
 * the customer back to /api/billing/iyzico/card, which reads the subscription again.
 */
export function CardUpdate({ workspaceId, can, owner, sandbox }: { workspaceId: string; can: boolean; owner: boolean; sandbox: boolean }) {
  const { lang } = useLang();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const back = `/workspace/${workspaceId}/bots#plan`;

  if (!can || !owner) {
    return (
      <div data-card-update="closed" className="grid max-w-[44rem] gap-5">
        <p className="eyebrow">{c.card.eyebrow[lang]}</p>
        <p className="leading-relaxed text-ink/80">{owner ? c.card.none[lang] : c.card.ownerOnly[lang]}</p>
        <Link href={back} className="text-link self-start">
          ← {c.checkout.back[lang]}
        </Link>
      </div>
    );
  }

  const open = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/card`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang }),
      });
      const body = (await res.json().catch(() => null)) as { content?: string; error?: string } | null;
      if (res.ok && body?.content) setContent(body.content);
      else setFailure(actionErrors[clientError(res.status === 429 ? "rate_limited" : body?.error)][lang]);
    } catch {
      setFailure(actionErrors.generic[lang]);
    }
    setBusy(false);
  };

  return (
    <div data-card-update={content ? "form" : "ready"} className="grid max-w-[52rem] gap-8">
      <header>
        <p className="eyebrow">{c.card.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4">{c.card.title[lang]}</h2>
        <p className="mt-4 max-w-[44rem] leading-relaxed text-ink/80">{c.card.lede[lang]}</p>
        {sandbox ? <p className="mt-3 text-[0.92rem] text-stone">{c.checkout.sandbox[lang]}</p> : null}
      </header>
      {content ? (
        <IyzicoForm content={content} />
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={open} disabled={busy} className="btn btn-solid disabled:opacity-50">
            {busy ? c.card.busy[lang] : c.card.open[lang]}
          </button>
          <Link href={back} className="text-link">
            {c.checkout.back[lang]}
          </Link>
        </div>
      )}
      {failure ? (
        <p role="alert" data-billing-error className="text-[#9a3b2e]">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
