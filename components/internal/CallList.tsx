"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CallLeadStatus, CallOutcome } from "@/lib/db/types";
import { callsCopy as c, discoveryFields, excelAnswers, excelQuestion, noReasons, outcomes, statusLabels } from "@/lib/internal/calls/copy";
import { siteLabel, telHref, type Today, type TodayRow } from "@/lib/internal/calls/today";
import { useLang } from "@/lib/i18n/lang";

/**
 * The owner's daily call list (docs/call-list.md), made for a phone. Opening it asks the
 * engine for today's places with their details fetched live from Google; they live only in
 * this page's memory. Each outcome is saved with one tap ("No" asks why, "Meeting set" opens
 * the discovery notes, "Don't call again" asks once more because it is for good).
 *
 * `preview`: the Studio's look at the page with made-up places, nothing sent anywhere.
 */
type Load = { state: "loading" } | { state: "ok"; today: Today } | { state: "error"; message: string } | { state: "ask" };

export function CallList({ preview }: { preview?: Today }) {
  const { lang } = useLang();
  const [load, setLoad] = useState<Load>(preview ? { state: "ok", today: preview } : { state: "loading" });
  const asked = useRef(false);

  const open = useCallback(
    async (again: boolean) => {
      setLoad({ state: "loading" });
      try {
        const res = await fetch("/api/internal/calls/today", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ again }),
          cache: "no-store",
        });
        const body = (await res.json().catch(() => null)) as (Today & { error?: string }) | null;
        if (!res.ok || !body) {
          setLoad({ state: "error", message: body?.error === "engine_closed" ? c.notConfigured[lang] : c.failed[lang] });
          return;
        }
        if (body.reason === "already") {
          setLoad({ state: "ask" });
          return;
        }
        setLoad({ state: "ok", today: body });
      } catch {
        setLoad({ state: "error", message: c.failed[lang] });
      }
    },
    [lang],
  );

  useEffect(() => {
    if (preview || asked.current) return;
    asked.current = true;
    void open(false);
  }, [open, preview]);

  return (
    <div className="mx-auto w-full max-w-[44rem] px-4 pt-8 pb-16 sm:px-6 sm:pt-12" data-call-list>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(1.6rem,6vw,2.2rem)] leading-tight font-medium">{c.title[lang]}</h1>
          {load.state === "ok" ? <p className="mt-1 text-stone">{dayLabel(load.today.day, lang)}</p> : null}
        </div>
        <Link href="/internal/calls/summary" className="text-link text-[0.95rem]">
          {c.toSummary[lang]}
        </Link>
      </header>

      {load.state === "loading" ? (
        <p className="mt-8 text-stone" role="status">
          {c.loading[lang]}
        </p>
      ) : null}
      {load.state === "error" ? (
        <p className="mt-8 text-[#9a3b2e]" role="alert" data-call-error>
          {load.message}
        </p>
      ) : null}
      {load.state === "ask" ? (
        <div className="mt-8 grid gap-4 rounded-2xl border border-line bg-cream p-5" data-call-ask>
          <p className="leading-relaxed">{c.already[lang]}</p>
          <button type="button" className="btn btn-solid justify-self-start" onClick={() => void open(true)}>
            {c.openAgain[lang]}
          </button>
        </div>
      ) : null}
      {load.state === "ok" ? <Day today={load.today} preview={Boolean(preview)} /> : null}

      <footer className="mt-10 grid gap-2 border-t border-line pt-5 text-[0.85rem] text-stone">
        <p>{c.privacy[lang]}</p>
        {/* Google's attribution for Places data shown without a map: the words "Google Maps", unchanged. */}
        <p data-google-attribution>
          {c.attributionLabel[lang]}{" "}
          <span lang="en" translate="no" className="font-medium text-ink" style={{ fontFamily: "Roboto, Arial, sans-serif" }}>
            Google Maps
          </span>
        </p>
      </footer>
    </div>
  );
}

function dayLabel(day: string, lang: "en" | "tr") {
  return new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
}

function Day({ today, preview }: { today: Today; preview: boolean }) {
  const { lang } = useLang();
  if (!today.ready && today.reason === "weekend") return <p className="mt-8 text-stone">{c.weekend[lang]}</p>;
  const fill = (s: string, v: Record<string, number>) => Object.entries(v).reduce((t, [k, n]) => t.replace(`{${k}}`, String(n)), s);
  const skipped = today.skipped.closed + today.skipped.no_phone;
  return (
    <>
      <div className="mt-5 grid gap-1.5 text-[0.92rem]">
        <p data-call-quota className={today.quota.used >= today.quota.cap * 0.9 ? "text-[#9a3b2e]" : "text-stone"}>
          {fill(c.quota[lang], { used: today.quota.used, cap: today.quota.cap })}
        </p>
        {skipped ? <p className="text-stone">{fill(c.skipped[lang], { closed: today.skipped.closed, noPhone: today.skipped.no_phone })}</p> : null}
        <p className="text-stone">{c.keepOpen[lang]}</p>
      </div>
      {today.quota.stopped ? (
        <p className="mt-4 rounded-xl border border-[#9a3b2e]/40 bg-[#9a3b2e]/5 p-4 text-[#7c2f24]" role="alert" data-call-stopped>
          {fill(c.stopped[lang], { cap: today.quota.cap })}
        </p>
      ) : null}
      {today.rows.length === 0 ? <p className="mt-8 text-stone">{c.empty[lang]}</p> : null}
      <ol className="mt-6 grid gap-4">
        {today.rows.map((row, i) => (
          <Row key={row.place_id} row={row} n={i + 1} preview={preview} />
        ))}
      </ol>
    </>
  );
}

type Saved = { outcome: CallOutcome; status: CallLeadStatus } | null;

async function post(path: string, body: unknown, preview: boolean): Promise<{ ok: boolean; status?: CallLeadStatus }> {
  if (preview) return { ok: true };
  try {
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const got = (await res.json().catch(() => null)) as { status?: CallLeadStatus } | null;
    return { ok: res.ok, status: got?.status };
  } catch {
    return { ok: false };
  }
}

function Row({ row, n, preview }: { row: TodayRow; n: number; preview: boolean }) {
  const { lang } = useLang();
  const [saved, setSaved] = useState<Saved>(null);
  const [panel, setPanel] = useState<null | "no" | "meeting" | "refuse">(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notes, setNotes] = useState(false);
  const calledBefore = row.status !== "new";

  const record = async (outcome: CallOutcome, extra: { no_reason?: string; next_step?: string; notes?: string } = {}) => {
    setBusy(true);
    setError(false);
    const got = await post("/api/internal/calls/log", { place_id: row.place_id, outcome, ...extra }, preview);
    setBusy(false);
    if (!got.ok) return setError(true);
    setSaved({ outcome, status: got.status ?? (outcome === "do_not_call" ? "refused" : outcome === "meeting_set" ? "meeting" : outcome === "customer" ? "customer" : "called") });
    setPanel(null);
    if (outcome === "meeting_set") setNotes(true);
  };

  const tap = (o: CallOutcome) => {
    if (o === "no") return setPanel("no");
    if (o === "meeting_set") return setPanel("meeting");
    if (o === "do_not_call") return setPanel("refuse");
    void record(o);
  };

  const label = outcomes.find((o) => o.id === saved?.outcome)?.label[lang];
  const where = [row.area || row.province, row.category].filter(Boolean).join(" · ");

  return (
    <li data-call-row={row.place_id} data-saved={saved?.outcome ?? ""} className={`rounded-2xl border border-line p-4 sm:p-5 ${saved || calledBefore ? "bg-white/40" : "bg-cream"}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 w-6 shrink-0 text-right text-[0.85rem] text-stone tabular-nums">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[1.12rem] leading-snug font-medium break-words">{row.name ?? (calledBefore ? statusLabels[row.status][lang] : c.noName[lang])}</p>
          <p className="mt-0.5 text-[0.9rem] text-stone">{where}</p>
          {row.address ? <p className="mt-0.5 text-[0.85rem] break-words text-stone/90">{row.address}</p> : null}
        </div>
      </div>

      {row.phone || row.website ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-9">
          {row.phone ? (
            <a href={telHref(row.phone)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 text-[1rem] font-medium text-cream tabular-nums" data-call-tel>
              {c.call[lang]} {row.phone}
            </a>
          ) : null}
          {row.website ? (
            <a href={row.website} target="_blank" rel="noopener noreferrer nofollow" className="text-link max-w-full truncate text-[0.95rem]">
              {siteLabel(row.website)}
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 pl-9">
        {saved ? (
          <div className="flex flex-wrap items-center gap-3 text-[0.95rem]" data-call-saved>
            <span className="rounded-full bg-ink/8 px-3 py-1">
              {c.done[lang]}: {label}
            </span>
            {saved.status === "refused" ? <span className="text-stone">{c.refusedNote[lang]}</span> : null}
            {saved.status !== "refused" ? (
              <button type="button" className="text-link" onClick={() => setSaved(null)}>
                {c.change[lang]}
              </button>
            ) : null}
          </div>
        ) : calledBefore && !panel ? (
          <div className="flex flex-wrap items-center gap-3 text-[0.95rem]">
            <span className="text-stone">{c.calledBefore[lang]}</span>
          </div>
        ) : panel === null ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={c.title[lang]}>
            {outcomes.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={busy}
                onClick={() => tap(o.id)}
                data-outcome={o.id}
                className={`min-h-11 rounded-xl border px-3 py-2 text-[0.95rem] transition-colors disabled:opacity-50 ${
                  o.tone === "good" ? "border-ink/30 bg-white/70 hover:bg-white" : o.tone === "stop" ? "border-[#9a3b2e]/40 text-[#7c2f24] hover:bg-[#9a3b2e]/5" : "border-line hover:bg-white/60"
                }`}
              >
                {o.label[lang]}
              </button>
            ))}
          </div>
        ) : panel === "no" ? (
          <NoPanel busy={busy} onCancel={() => setPanel(null)} onSave={(extra) => void record("no", extra)} />
        ) : panel === "meeting" ? (
          <MeetingPanel busy={busy} onCancel={() => setPanel(null)} onSave={(extra) => void record("meeting_set", extra)} />
        ) : (
          <div className="grid gap-3 rounded-xl border border-[#9a3b2e]/40 p-3" data-call-refuse>
            <p>{c.refusedNote[lang]}</p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} className="btn btn-solid" onClick={() => void record("do_not_call")}>
                {outcomes.find((o) => o.id === "do_not_call")!.label[lang]}
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setPanel(null)}>
                {c.cancel[lang]}
              </button>
            </div>
          </div>
        )}
        {error ? (
          <p className="mt-2 text-[0.9rem] text-[#9a3b2e]" role="alert">
            {c.saveFailed[lang]}
          </p>
        ) : null}
        {notes ? <DiscoveryForm placeId={row.place_id} preview={preview} /> : null}
      </div>
    </li>
  );
}

function NoPanel({ busy, onCancel, onSave }: { busy: boolean; onCancel: () => void; onSave: (x: { no_reason: string; next_step?: string; notes?: string }) => void }) {
  const { lang } = useLang();
  const [reason, setReason] = useState("");
  const [other, setOther] = useState(false);
  const [noteText, setNoteText] = useState("");
  const ok = reason.trim().length >= 2;
  return (
    <div className="grid gap-3" data-call-no>
      <p className="font-medium">{c.reasonTitle[lang]}</p>
      <div className="flex flex-wrap gap-2">
        {noReasons.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={!other && reason === r}
            onClick={() => {
              setOther(false);
              setReason(r);
            }}
            className={`min-h-10 rounded-full border px-3.5 text-[0.92rem] ${!other && reason === r ? "border-ink bg-ink text-cream" : "border-line"}`}
          >
            {r}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={other}
          onClick={() => {
            setOther(true);
            setReason("");
          }}
          className={`min-h-10 rounded-full border px-3.5 text-[0.92rem] ${other ? "border-ink bg-ink text-cream" : "border-line"}`}
        >
          {c.reasonOther[lang]}
        </button>
      </div>
      {other ? <input autoFocus maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} aria-label={c.reasonOther[lang]} className="field" /> : null}
      <textarea rows={2} maxLength={2000} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder={c.notes[lang]} aria-label={c.notes[lang]} className="field" />
      <div className="flex gap-2">
        <button type="button" disabled={!ok || busy} className="btn btn-solid disabled:opacity-50" onClick={() => onSave({ no_reason: reason.trim(), notes: noteText.trim() || undefined })}>
          {c.save[lang]}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {c.cancel[lang]}
        </button>
      </div>
    </div>
  );
}

function MeetingPanel({ busy, onCancel, onSave }: { busy: boolean; onCancel: () => void; onSave: (x: { next_step?: string; notes?: string }) => void }) {
  const { lang } = useLang();
  const [next, setNext] = useState("");
  return (
    <div className="grid gap-3" data-call-meeting>
      <input maxLength={500} value={next} onChange={(e) => setNext(e.target.value)} placeholder={c.nextStep[lang]} aria-label={c.nextStep[lang]} className="field" />
      <div className="flex gap-2">
        <button type="button" disabled={busy} className="btn btn-solid disabled:opacity-50" onClick={() => onSave({ next_step: next.trim() || undefined })}>
          {c.save[lang]}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {c.cancel[lang]}
        </button>
      </div>
    </div>
  );
}

function DiscoveryForm({ placeId, preview }: { placeId: string; preview: boolean }) {
  const { lang } = useLang();
  const [values, setValues] = useState<Record<string, string>>({});
  const [excel, setExcel] = useState<"yes" | "no" | "unknown" | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const save = async () => {
    setState("busy");
    const body: Record<string, string> = { place_id: placeId };
    for (const [k, v] of Object.entries(values)) if (v.trim()) body[k] = v.trim();
    if (excel) body.can_export_excel = excel;
    const got = await post("/api/internal/calls/note", body, preview);
    setState(got.ok ? "saved" : "error");
  };
  if (state === "saved")
    return (
      <p className="mt-4 text-[0.95rem] text-stone" data-discovery-saved>
        {c.discoverySaved[lang]}
      </p>
    );
  return (
    <form
      className="mt-4 grid gap-3 rounded-xl border border-line bg-white/50 p-4"
      data-discovery
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="font-medium">{c.discoveryTitle[lang]}</p>
      {discoveryFields.map((f) => (
        <label key={f.id} className="grid gap-1 text-[0.92rem]">
          <span>{f.label[lang]}</span>
          {f.id === "accounting_software" ? (
            <input maxLength={200} value={values[f.id] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))} className="field" />
          ) : (
            <textarea rows={2} maxLength={1000} value={values[f.id] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))} className="field" />
          )}
        </label>
      ))}
      <fieldset className="grid gap-2 text-[0.92rem]">
        <legend className="mb-1">{excelQuestion[lang]}</legend>
        <div className="flex flex-wrap gap-2">
          {excelAnswers.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={excel === a.id}
              onClick={() => setExcel(a.id)}
              className={`min-h-10 rounded-full border px-3.5 ${excel === a.id ? "border-ink bg-ink text-cream" : "border-line"}`}
            >
              {a.label[lang]}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={state === "busy"} className="btn btn-solid justify-self-start disabled:opacity-50">
        {c.save[lang]}
      </button>
      {state === "error" ? (
        <p className="text-[0.9rem] text-[#9a3b2e]" role="alert">
          {c.saveFailed[lang]}
        </p>
      ) : null}
    </form>
  );
}
