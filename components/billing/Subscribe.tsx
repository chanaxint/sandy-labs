"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { actionErrors, clientError } from "@/lib/account/copy";
import { billingCopy as c } from "@/lib/billing/copy";
import { billingDetailsSchema } from "@/lib/billing/customer";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";

type Field = "name" | "surname" | "gsm" | "identityNumber" | "city" | "address" | "zipCode";
const fields: { id: Field; label: "name" | "surname" | "gsm" | "identity" | "city" | "zip" | "address"; type?: string; mode?: "numeric" | "tel"; auto?: string; wide?: boolean; optional?: boolean }[] = [
  { id: "name", label: "name", auto: "given-name" },
  { id: "surname", label: "surname", auto: "family-name" },
  { id: "gsm", label: "gsm", type: "tel", mode: "tel", auto: "tel" },
  { id: "identityNumber", label: "identity", mode: "numeric", auto: "off" },
  { id: "city", label: "city", auto: "address-level1" },
  { id: "zipCode", label: "zip", mode: "numeric", auto: "postal-code", optional: true },
  { id: "address", label: "address", auto: "street-address", wide: true },
];

/**
 * The checkout: billing details checked here (and again on the server), sent to iyzico through
 * our server, then iyzico's card form shown on this page. iyzico takes the card and sends the
 * customer back to /api/billing/iyzico/callback; nothing is believed until iyzico's API says so.
 */
export function Subscribe({ workspaceId, offer, open, sandbox }: { workspaceId: string; offer: { id: string; name: Localized; price: { amount: number; currency: "TRY" } | null } | null; open: boolean; sandbox: boolean }) {
  const { lang } = useLang();
  const [values, setValues] = useState<Record<Field, string>>({ name: "", surname: "", gsm: "", identityNumber: "", city: "", address: "", zipCode: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, true>>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const back = `/workspace/${workspaceId}/bots#plan`;

  // iyzico's form arrives as a <script> block: run it so it draws its form in #iyzipay-checkout-form.
  useEffect(() => {
    if (!content || !holder.current) return;
    const doc = new DOMParser().parseFromString(content, "text/html");
    const added: HTMLScriptElement[] = [];
    for (const old of doc.querySelectorAll("script")) {
      const s = document.createElement("script");
      if (old.src) s.src = old.src;
      else s.text = old.text;
      document.body.appendChild(s);
      added.push(s);
    }
    return () => added.forEach((s) => s.remove());
  }, [content]);

  if (!offer || !open) {
    return (
      <div data-subscribe="closed" className="grid max-w-[44rem] gap-5">
        <p className="eyebrow">{c.checkout.eyebrow[lang]}</p>
        <p className="leading-relaxed text-ink/80">{offer ? actionErrors.not_for_sale[lang] : actionErrors.invalid[lang]}</p>
        <Link href={back} className="text-link self-start">
          ← {c.checkout.back[lang]}
        </Link>
      </div>
    );
  }

  const price = offer.price
    ? c.perMonth[lang].replace("{price}", new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB", { style: "currency", currency: offer.price.currency, maximumFractionDigits: 0 }).format(offer.price.amount))
    : "";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = billingDetailsSchema.safeParse({ ...values, zipCode: values.zipCode.trim() || undefined });
    if (!parsed.success) {
      const bad: Partial<Record<Field, true>> = {};
      for (const issue of parsed.error.issues) bad[issue.path[0] as Field] = true;
      setErrors(bad);
      return;
    }
    setErrors({});
    setBusy(true);
    setFailure(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ offer: offer.id, details: { ...values, zipCode: values.zipCode.trim() || undefined }, lang }),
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
    <div data-subscribe={content ? "card" : "details"} className="grid max-w-[52rem] gap-8">
      <header>
        <p className="eyebrow">{c.checkout.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4">{offer.name[lang]}</h2>
        {price ? <p className="mt-2 text-[1.1rem]">{price}</p> : null}
        <p className="mt-4 max-w-[44rem] leading-relaxed text-ink/80">{c.checkout.lede[lang]}</p>
        {sandbox ? <p className="mt-3 text-[0.92rem] text-stone">{c.checkout.sandbox[lang]}</p> : null}
      </header>

      {content ? (
        <div className="grid gap-3">
          <p>{c.checkout.form[lang]}</p>
          <div ref={holder} id="iyzipay-checkout-form" className="responsive" />
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
          {fields.map((f) => (
            <label key={f.id} className={`grid content-start gap-1.5 ${f.wide ? "sm:col-span-2" : ""}`}>
              <span className="text-[0.92rem]">{c.checkout[f.label][lang]}</span>
              {f.wide ? (
                <textarea
                  rows={3}
                  value={values[f.id]}
                  onChange={(e) => setValues({ ...values, [f.id]: e.target.value })}
                  autoComplete={f.auto}
                  aria-invalid={errors[f.id] || undefined}
                  className="rounded-xl border border-line bg-white/60 px-4 py-3"
                />
              ) : (
                <input
                  type={f.type ?? "text"}
                  inputMode={f.mode}
                  value={values[f.id]}
                  onChange={(e) => setValues({ ...values, [f.id]: f.mode === "numeric" ? e.target.value.replace(/\D/g, "") : e.target.value })}
                  maxLength={f.id === "identityNumber" ? 11 : f.id === "zipCode" ? 5 : 120}
                  autoComplete={f.auto}
                  placeholder={f.id === "gsm" ? c.checkout.gsmHint[lang] : undefined}
                  aria-invalid={errors[f.id] || undefined}
                  className="rounded-xl border border-line bg-white/60 px-4 py-3"
                />
              )}
              {f.id === "identityNumber" ? <span className="text-[0.84rem] text-stone">{c.checkout.identityHelp[lang]}</span> : null}
              {errors[f.id] ? (
                <span data-billing-error={f.id} className="text-[0.88rem] text-[#9a3b2e]">
                  {c.checkout.errors[f.id][lang]}
                </span>
              ) : null}
            </label>
          ))}
          <div className="grid gap-3 sm:col-span-2">
            {failure ? (
              <p role="alert" className="text-[#9a3b2e]">
                {failure}
              </p>
            ) : null}
            <button type="submit" disabled={busy} className="btn btn-solid self-start justify-self-start disabled:opacity-50">
              {busy ? c.checkout.busy[lang] : c.checkout.next[lang]}
            </button>
          </div>
        </form>
      )}

      <Link href={back} className="text-link self-start">
        ← {c.checkout.back[lang]}
      </Link>
    </div>
  );
}
