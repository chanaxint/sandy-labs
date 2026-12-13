"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { sendContactMessage } from "@/app/actions/contact";
import { SmartLink } from "@/components/ui/SmartLink";
import { contactLimits, contactTopics, type ContactField, type ContactState } from "@/lib/contact/schema";
import { services } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";
import { home } from "@/lib/site/home";

const privacyRoute = "/legal/privacy";

/**
 * The contact form: name, e-mail, company (optional), topic, message, the privacy notice.
 * Sent by a server action (app/actions/contact.ts) that validates, rate-limits, stores and
 * notifies. While nothing can receive messages (`ready` false), the form isn't shown at all:
 * a plain notice says so, and nothing pretends to send.
 */
export function ContactForm({ ready }: { ready: boolean }) {
  const { lang } = useLang();
  const c = home.contact.form;
  const request = useRequest();

  if (!ready) {
    return (
      <div data-contact-state="not-connected" role="note" className="rounded-[1.25rem] border border-ink/25 bg-ivory/60 p-6 md:p-8">
        <p className="eyebrow flex flex-wrap items-center gap-3">
          <span>{c.title[lang]}</span>
          <span className="rounded-full border border-line px-3 py-1 text-[0.68rem] tracking-[0.14em]">{c.notConnected.status[lang]}</span>
        </p>
        <p className="display-3 mt-4">{c.notConnected.title[lang]}</p>
        <p className="mt-3 max-w-[36rem] leading-relaxed text-ink/75">{c.notConnected.note[lang]}</p>
        {request ? <RequestNote about={request.about} /> : null}
      </div>
    );
  }
  // Remounted once the request is read, so it fills the fields.
  return <ConnectedForm key={request ? "request" : "plain"} request={request} />;
}

type Request = { topic: string; about: string };

/**
 * What a link asked about (the bots page's "Let's start with this set": `?topic=flow&about=…`):
 * read once on the client, the topic only if it is one of the form's.
 */
function useRequest(): Request | null {
  const [request, setRequest] = useState<Request | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const about = (q.get("about") ?? "").trim().slice(0, 600);
    const topic = q.get("topic") ?? "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL once on mount
    if (about) setRequest({ about, topic: (contactTopics as readonly string[]).includes(topic) ? topic : "" });
  }, []);
  return request;
}

/** The request, shown as it was asked (in both states of the form). */
function RequestNote({ about }: { about: string }) {
  const { lang } = useLang();
  return (
    <p data-contact-request className="mt-5 rounded-xl border border-ink/15 bg-ivory px-4 py-3 text-[0.95rem] leading-relaxed text-ink/85">
      <span className="text-stone">{home.contact.form.request[lang]}: </span>
      {about}
    </p>
  );
}

function ConnectedForm({ request }: { request: Request | null }) {
  const { lang } = useLang();
  const c = home.contact.form;
  const [state, action] = useActionState<ContactState, FormData>(sendContactMessage, { status: "idle" });
  const id = useId();

  if (state.status === "sent") {
    return (
      <div data-contact-state="sent" role="status" className="rounded-[1.25rem] border border-ink/25 bg-ivory/60 p-6 md:p-8">
        <p className="display-3">{c.sent[lang]}</p>
      </div>
    );
  }

  const bad = new Set<ContactField>(state.status === "error" ? (state.fields ?? []) : []);
  const err = (f: ContactField) =>
    bad.has(f) ? (
      <p id={`${id}-${f}-error`} className="text-[0.85rem] text-[#9a3b2e]">
        {c.fieldErrors[f][lang]}
      </p>
    ) : null;
  const aria = (f: ContactField) => ({ "aria-invalid": bad.has(f) || undefined, "aria-describedby": bad.has(f) ? `${id}-${f}-error` : undefined });
  const [before, after] = c.consent[lang].split("{link}");

  return (
    <form action={action} data-contact-state="ready" className="relative grid gap-5 rounded-[1.25rem] border border-ink/25 bg-ivory/60 p-6 md:p-8" noValidate>
      <p className="eyebrow">{c.title[lang]}</p>
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot: hidden from people and assistive technology; bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>{c.honeypot[lang]}</label>
        <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <label htmlFor={`${id}-name`} className="text-[0.9rem] text-ink/80">
            {c.name[lang]}
          </label>
          <input id={`${id}-name`} name="name" className="field" autoComplete="name" required maxLength={contactLimits.name} {...aria("name")} />
          {err("name")}
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${id}-email`} className="text-[0.9rem] text-ink/80">
            {c.email[lang]}
          </label>
          <input id={`${id}-email`} name="email" type="email" className="field" autoComplete="email" required maxLength={contactLimits.email} spellCheck={false} {...aria("email")} />
          {err("email")}
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${id}-company`} className="text-[0.9rem] text-ink/80">
            {c.company[lang]} <span className="text-stone">({c.optional[lang]})</span>
          </label>
          <input id={`${id}-company`} name="company" className="field" autoComplete="organization" maxLength={contactLimits.company} {...aria("company")} />
          {err("company")}
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${id}-topic`} className="text-[0.9rem] text-ink/80">
            {c.topic[lang]}
          </label>
          <select id={`${id}-topic`} name="topic" className="field" required defaultValue={request?.topic ?? ""} {...aria("topic")}>
            <option value="" disabled>
              {c.topicChoose[lang]}
            </option>
            {contactTopics.map((t) => (
              <option key={t} value={t}>
                {t === "other" ? c.topicOther[lang] : services.find((s) => s.id === t)!.name}
              </option>
            ))}
          </select>
          {err("topic")}
        </div>
      </div>
      <div className="grid gap-2">
        <label htmlFor={`${id}-message`} className="text-[0.9rem] text-ink/80">
          {c.message[lang]}
        </label>
        <textarea id={`${id}-message`} name="message" rows={5} defaultValue={request?.about} className="field" required minLength={contactLimits.messageMin} maxLength={contactLimits.message} {...aria("message")} />
        {err("message")}
      </div>
      <div className="grid gap-2">
        <label className="flex items-start gap-3 text-[0.95rem] leading-relaxed text-ink/80">
          <input name="consent" type="checkbox" required className="mt-1.5 size-4 shrink-0 accent-[var(--color-ink)]" {...aria("consent")} />
          <span>
            {before}
            <SmartLink href={privacyRoute} className="underline underline-offset-4">
              {c.consentLink[lang]}
            </SmartLink>
            {after}
          </span>
        </label>
        {err("consent")}
      </div>
      <p role="alert" aria-live="polite" className="min-h-[1.5rem] text-[0.95rem] text-[#9a3b2e]">
        {state.status === "error" ? c.errors[state.error][lang] : null}
      </p>
      <div>
        <Submit />
      </div>
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  const { lang } = useLang();
  const c = home.contact.form;
  return (
    <button type="submit" disabled={pending} className="btn btn-solid w-full justify-center disabled:opacity-60 sm:w-auto">
      {pending ? c.sending[lang] : c.submit[lang]}
      {pending ? null : <span aria-hidden>→</span>}
    </button>
  );
}
