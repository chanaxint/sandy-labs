"use client";

import { useCallback, useEffect, useState } from "react";
import { actionErrors, clientError } from "@/lib/account/copy";
import { isHandover, reachHref, type Inbox, type InboxRequest } from "@/lib/bots/inbox";
import { inboxCopy as c } from "@/lib/bots/inboxCopy";
import { useLang } from "@/lib/i18n/lang";

/**
 * The customer assistant's inbox: requests and handovers from the website chat, read from the
 * bot engine (where they are kept) through the site, each with how to reach the visitor and the
 * end of the conversation. Marking one done is the engine's to record; the list then follows.
 */
export function AssistantInbox({ workspaceId }: { workspaceId: string }) {
  const { lang } = useLang();
  const [show, setShow] = useState<"new" | "all">("new");
  const [items, setItems] = useState<InboxRequest[] | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = `/api/workspaces/${workspaceId}/bots/assistant/inbox`;

  type Got = { ok: true; inbox: Inbox } | { ok: false; error: string };
  const fetchInbox = useCallback(
    async (which: "new" | "all", before: number | null): Promise<Got> => {
      try {
        const res = await fetch(`${base}?show=${which}${before ? `&before=${before}` : ""}`, { cache: "no-store" });
        const body = (await res.json().catch(() => null)) as (Inbox & { error?: string }) | null;
        if (res.ok && body && Array.isArray(body.requests)) return { ok: true, inbox: body };
        return { ok: false, error: actionErrors[clientError(res.status === 429 ? "rate_limited" : body?.error)][lang] };
      } catch {
        return { ok: false, error: actionErrors.generic[lang] };
      }
    },
    [base, lang],
  );
  const apply = useCallback((got: Got, append: boolean) => {
    if (!got.ok) {
      setError(got.error);
      return;
    }
    setError(null);
    setItems((prev) => (append && prev ? [...prev, ...got.inbox.requests] : got.inbox.requests));
    setWaiting(got.inbox.new);
    setMore(got.inbox.more);
  }, []);
  const load = async (which: "new" | "all", before: number | null) => {
    setBusy(true);
    apply(await fetchInbox(which, before), Boolean(before));
    setBusy(false);
  };

  // The first read, and again whenever the list switches (results arrive in a callback).
  useEffect(() => {
    let live = true;
    void fetchInbox(show, null).then((got) => live && apply(got, false));
    return () => {
      live = false;
    };
  }, [fetchInbox, apply, show]);

  const mark = async (r: InboxRequest, status: "new" | "done") => {
    setError(null);
    try {
      const res = await fetch(`${base}/${r.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status }) });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(actionErrors[clientError(res.status === 429 ? "rate_limited" : body?.error)][lang]);
        return;
      }
      setWaiting((n) => Math.max(0, n + (status === "done" ? -1 : 1)));
      setItems((prev) => (prev ?? []).flatMap((x) => (x.id !== r.id ? [x] : show === "new" && status === "done" ? [] : [{ ...x, status }])));
    } catch {
      setError(actionErrors.generic[lang]);
    }
  };

  const when = (iso: string) => {
    const t = Date.parse(iso);
    return Number.isFinite(t) ? new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(t) : "";
  };

  return (
    <section id="inbox" aria-labelledby="inbox-title" data-assistant-inbox className="grid scroll-mt-28 gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[44rem]">
          <h3 id="inbox-title" className="text-[1.35rem] font-medium">
            {c.title[lang]}
            {waiting ? (
              <span data-inbox-waiting className="ml-3 rounded-full bg-ink px-2.5 py-0.5 align-middle text-[0.8rem] text-cream">
                {c.waiting[lang].replace("{n}", String(waiting))}
              </span>
            ) : null}
          </h3>
          <p className="mt-2 leading-relaxed text-ink/80">{c.lede[lang]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label={c.title[lang]} className="flex rounded-full border border-line p-1">
            {(["new", "all"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={show === v}
                onClick={() => {
                  if (v === show) return;
                  setItems(null);
                  setShow(v);
                }}
                className={`rounded-full px-4 py-1.5 text-[0.92rem] ${show === v ? "bg-ink text-cream" : ""}`}
              >
                {v === "new" ? c.showNew[lang] : c.showAll[lang]}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => void load(show, null)} disabled={busy} className="text-link text-[0.92rem] disabled:opacity-50">
            {c.refresh[lang]}
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" data-inbox-error className="text-[#9a3b2e]">
          {error}
        </p>
      ) : null}
      {items === null && !error ? <p className="text-stone">{c.loading[lang]}</p> : null}
      {items && items.length === 0 ? <p data-inbox-empty className="text-stone">{show === "new" ? c.emptyNew[lang] : c.emptyAll[lang]}</p> : null}

      {items && items.length ? (
        <ul className="grid gap-3">
          {items.map((r) => (
            <Request key={r.id} r={r} when={when} onMark={mark} />
          ))}
        </ul>
      ) : null}

      {more && items?.length ? (
        <button type="button" onClick={() => void load(show, items.at(-1)!.id)} disabled={busy} className="btn btn-quiet justify-self-start disabled:opacity-50">
          {c.more[lang]}
        </button>
      ) : null}
      <p className="text-[0.88rem] text-stone">{c.privacy[lang]}</p>
    </section>
  );
}

function Request({ r, when, onMark }: { r: InboxRequest; when: (iso: string) => string; onMark: (r: InboxRequest, s: "new" | "done") => Promise<void> }) {
  const { lang } = useLang();
  const [busy, setBusy] = useState(false);
  const href = reachHref(r.reach);
  const handover = isHandover(r);
  const facts: [string, string | null][] = [
    [c.name[lang], r.name],
    [c.service[lang], r.service],
    [c.preference[lang], r.preference],
    [c.detail[lang], r.detail],
  ];
  return (
    <li data-inbox-request={r.id} data-status={r.status} className={`grid gap-4 rounded-[1.25rem] border border-line p-5 sm:p-6 ${r.status === "done" ? "bg-white/30" : "bg-cream"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[0.78rem] tracking-[0.12em] text-stone uppercase">{handover ? c.handover[lang] : c.request[lang]}</p>
          <p className="mt-1 text-[1.1rem] font-medium">{handover ? r.detail ?? c.handover[lang] : r.kind ?? c.request[lang]}</p>
        </div>
        <p className="text-[0.88rem] text-stone">{when(r.at)}</p>
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-[0.95rem] sm:grid-cols-[auto_1fr]">
        {facts
          .filter(([, v]) => v && !(handover && v === r.detail))
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-stone">{k}</dt>
              <dd className="break-words">{v}</dd>
            </div>
          ))}
        <dt className="text-stone">{c.reach[lang]}</dt>
        <dd>
          {r.reach ? (
            href ? (
              <a href={href} className="text-link break-all">
                {r.reach}
              </a>
            ) : (
              <span className="break-all">{r.reach}</span>
            )
          ) : (
            <span className="text-stone">{c.noReach[lang]}</span>
          )}
        </dd>
      </dl>
      {r.conversation.length ? (
        <details>
          <summary className="cursor-pointer text-[0.92rem]">{c.talk[lang]}</summary>
          <ol className="mt-3 grid gap-2">
            {r.conversation.map((m, i) => (
              <li key={i} className={`max-w-[38rem] rounded-xl px-3.5 py-2 text-[0.92rem] ${m.role === "customer" ? "border border-line" : "justify-self-end bg-white/60"}`}>
                <span className="block text-[0.75rem] text-stone">{c.roles[m.role][lang]}</span>
                <span className="whitespace-pre-wrap break-words">{m.text}</span>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {r.status === "new" ? (
          <button
            type="button"
            data-inbox-done
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onMark(r, "done");
              setBusy(false);
            }}
            className="btn btn-solid disabled:opacity-50"
          >
            {c.done[lang]}
          </button>
        ) : (
          <>
            <span className="text-[0.92rem] text-stone">✓ {c.isDone[lang]}</span>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onMark(r, "new");
                setBusy(false);
              }}
              className="text-link text-[0.92rem] disabled:opacity-50"
            >
              {c.reopen[lang]}
            </button>
          </>
        )}
      </div>
    </li>
  );
}
