"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CallLeadStatus, CallOutcome } from "@/lib/db/types";
import {
  callsCopy as c,
  closerOutcomes,
  discoveryFields,
  excelAnswers,
  excelQuestion,
  noReasons,
  outcomeLabels,
  outcomes,
  statusLabels,
  type OutcomeButton,
} from "@/lib/internal/calls/copy";
import { callSaved, MyDay } from "@/components/internal/InternalShell";
import { teamCopy as t } from "@/lib/internal/calls/team";
import { siteLabel, telHref, type Today, type TodayRow } from "@/lib/internal/calls/today";
import { useLang } from "@/lib/i18n/lang";

/**
 * A cold caller's list for the day (docs/call-list.md), made for a phone. Opening it asks the
 * engine for their call-backs due today and their own new places, details fetched live from
 * Google; they live only in this page's memory. Each outcome is saved with one tap ("No" asks
 * why, "Call back" asks when, "Interested" hands the place to a closer with a note, "Don't
 * call again" asks once more because it is for good).
 *
 * `preview`: the Studio's look at the page with made-up places, nothing sent anywhere.
 */
type Load = { state: "loading" } | { state: "ok"; today: Today } | { state: "error"; code: "engine_closed" | "failed" } | { state: "ask" };
export type Closer = { user_id: string; display_name: string };

export function CallList({ preview, closers }: { preview?: Today; closers: Closer[] }) {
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
          setLoad({ state: "error", code: body?.error === "engine_closed" ? "engine_closed" : "failed" });
          return;
        }
        if (body.reason === "already") {
          setLoad({ state: "ask" });
          return;
        }
        setLoad({ state: "ok", today: body });
      } catch {
        setLoad({ state: "error", code: "failed" });
      }
    },
    [],
  );

  useEffect(() => {
    if (preview || asked.current) return;
    asked.current = true;
    void open(false);
  }, [open, preview]);

  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:mx-0 lg:px-0" data-call-list>
      <header>
        <h1 className="text-[clamp(1.6rem,6vw,2.2rem)] leading-tight font-medium">{c.title[lang]}</h1>
        {load.state === "ok" ? <p className="mt-1 text-stone">{dayLabel(load.today.day, lang)}</p> : null}
      </header>

      {load.state === "loading" ? (
        <p className="mt-8 text-stone" role="status">
          {c.loading[lang]}
        </p>
      ) : null}
      {load.state === "error" ? (
        <p className="mt-8 text-[#9a3b2e]" role="alert" data-call-error>
          {load.code === "engine_closed" ? c.notConfigured[lang] : c.failed[lang]}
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
      {load.state === "ok" ? <Day today={load.today} preview={Boolean(preview)} closers={closers} /> : null}

      <PlacesFooter />
    </div>
  );
}

/** What is kept and Google's attribution, under every page that shows Places data. */
export function PlacesFooter() {
  const { lang } = useLang();
  return (
    <>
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
    </>
  );
}

function dayLabel(day: string, lang: "en" | "tr") {
  return new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
}

function Day({ today, preview, closers }: { today: Today; preview: boolean; closers: Closer[] }) {
  const { lang } = useLang();
  // Places saved on this page (what is left on the list for "Your day").
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const mark = useCallback((id: string) => setDone((d) => (d.has(id) ? d : new Set(d).add(id))), []);
  if (!today.ready && today.reason === "weekend") return <p className="mt-8 text-stone">{c.weekend[lang]}</p>;
  const fill = (s: string, v: Record<string, number>) => Object.entries(v).reduce((t, [k, n]) => t.replace(`{${k}}`, String(n)), s);
  const skipped = today.skipped.closed + today.skipped.no_phone;
  return (
    <>
      <MyDay left={today.rows.length - done.size} />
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
          <Row key={row.place_id} row={row} n={i + 1} preview={preview} closers={closers} buttons={outcomes} onSaved={mark} />
        ))}
      </ol>
    </>
  );
}

type Saved = { outcome: CallOutcome; status: CallLeadStatus } | null;
type Extra = { no_reason?: string; next_step?: string; notes?: string; closer_id?: string; when?: string; talk_minutes?: number };

/**
 * How long they talked (migration 0012): asked on every outcome where someone answered,
 * suggested from the time since "Call" was pressed (the page can't see the call itself), and
 * corrected by the caller.
 */
function MinutesField({ value, onChange, estimated }: { value: string; onChange: (v: string) => void; estimated: boolean }) {
  const { lang } = useLang();
  const n = Number(value.replace(",", "."));
  const step = (d: number) => onChange(String(Math.max(0, Math.min(240, (Number.isFinite(n) ? n : 0) + d))));
  return (
    <div className="grid gap-1" data-call-minutes>
      <label className="text-[0.92rem] font-medium" htmlFor={undefined}>
        {t.talkMinutes[lang]}
      </label>
      <div className="flex items-center gap-2">
        <button type="button" className="h-11 w-11 rounded-full border border-line text-[1.2rem]" aria-label="−1" onClick={() => step(-1)}>
          −
        </button>
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 5))}
          aria-label={t.talkMinutes[lang]}
          className="field h-11 !w-20 text-center tabular-nums"
          data-call-minutes-input
        />
        <button type="button" className="h-11 w-11 rounded-full border border-line text-[1.2rem]" aria-label="+1" onClick={() => step(1)}>
          +
        </button>
        <span className="text-[0.92rem] text-stone">{t.minutesShort[lang]}</span>
      </div>
      {estimated ? <p className="text-[0.82rem] text-stone">{t.estimated[lang]}</p> : null}
    </div>
  );
}

/** Minutes since a moment (outside render: only called from event handlers). */
const minutesSince = (t0: number) => Math.max(1, Math.round((Date.now() - t0) / 60_000));
const nowMs = () => Date.now();

const minutesOk = (v: string) => {
  const n = Number(v.replace(",", "."));
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 240;
};
const minutesOf = (v: string) => Math.round(Number(v.replace(",", ".")) * 10) / 10;

export async function post(path: string, body: unknown, preview: boolean): Promise<{ ok: boolean; status?: CallLeadStatus }> {
  if (preview) return { ok: true };
  try {
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const got = (await res.json().catch(() => null)) as { status?: CallLeadStatus } | null;
    return { ok: res.ok, status: got?.status };
  } catch {
    return { ok: false };
  }
}

const guessStatus: Partial<Record<CallOutcome, CallLeadStatus>> = {
  do_not_call: "refused",
  meeting_set: "meeting",
  customer: "customer",
  interested: "interested",
  callback: "callback",
  lost: "lost",
};

/**
 * One place with its outcome buttons: a caller's (`outcomes`) or a closer's (`closerOutcomes`).
 * `below`: what the closer queue shows under it (who handed it over and their notes).
 */
export function Row({
  row,
  n,
  preview,
  buttons,
  closers = [],
  below,
  onSaved,
}: {
  row: TodayRow;
  n?: number;
  preview: boolean;
  buttons: OutcomeButton[];
  closers?: Closer[];
  below?: React.ReactNode;
  /** After an outcome is saved (the list counts what is left). */
  onSaved?: (placeId: string) => void;
}) {
  const { lang } = useLang();
  const [saved, setSaved] = useState<Saved>(null);
  const [panel, setPanel] = useState<null | "no" | "lost" | "when" | "meeting" | "hand" | "refuse" | "done">(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notes, setNotes] = useState(false);
  // When "Call" was pressed (the minutes are suggested from it) and the minutes for this outcome.
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [minutes, setMinutes] = useState("");
  const [estimated, setEstimated] = useState(false);
  const closerMode = buttons === closerOutcomes;
  const calledBefore = !closerMode && row.status !== "new" && row.status !== "callback";

  const record = async (outcome: CallOutcome, extra: Extra = {}) => {
    setBusy(true);
    setError(false);
    const talk = outcome === "no_answer" || outcome === "busy" ? {} : { talk_minutes: minutesOf(minutes) };
    const got = await post("/api/internal/calls/log", { place_id: row.place_id, outcome, ...extra, ...talk }, preview);
    setBusy(false);
    if (!got.ok) return setError(true);
    setSaved({ outcome, status: got.status ?? guessStatus[outcome] ?? (closerMode ? row.status : "called") });
    setPanel(null);
    if (outcome === "meeting_set") setNotes(true);
    onSaved?.(row.place_id);
    callSaved();
  };

  const tap = (o: CallOutcome) => {
    if (o !== "no_answer" && o !== "busy") {
      const guess = startedAt ? minutesSince(startedAt) : null;
      setMinutes(guess === null ? "" : String(guess));
      setEstimated(guess !== null);
    }
    if (o === "customer") return setPanel("done");
    if (o === "no") return setPanel("no");
    if (o === "lost") return setPanel("lost");
    if (o === "callback") return setPanel("when");
    if (o === "meeting_set") return setPanel("meeting");
    if (o === "interested") return setPanel("hand");
    if (o === "do_not_call") return setPanel("refuse");
    void record(o);
  };

  const label = saved ? outcomeLabels[saved.outcome][lang] : null;
  const where = [row.area || row.province, row.category].filter(Boolean).join(" · ");

  return (
    <li data-call-row={row.place_id} data-saved={saved?.outcome ?? ""} className={`rounded-2xl border border-line p-4 sm:p-5 ${saved || calledBefore ? "bg-white/40" : "bg-cream"}`}>
      <div className="flex items-start gap-3">
        {n !== undefined ? <span className="mt-0.5 w-6 shrink-0 text-right text-[0.85rem] text-stone tabular-nums">{n}</span> : null}
        <div className="min-w-0 flex-1">
          <p className="text-[1.12rem] leading-snug font-medium break-words">
            {row.name ?? (calledBefore ? statusLabels[row.status][lang] : c.noName[lang])}
            {!closerMode && row.status === "callback" ? (
              <span className="ml-2 inline-block rounded-full bg-[#e8d9b8] px-2.5 py-0.5 align-middle text-[0.78rem] font-normal" data-callback>
                {t.callbackBadge[lang]}
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 text-[0.9rem] text-stone">{where}</p>
          {row.address ? <p className="mt-0.5 text-[0.85rem] break-words text-stone/90">{row.address}</p> : null}
        </div>
      </div>

      {row.phone || row.website ? (
        <div className={`mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 ${n !== undefined ? "pl-9" : ""}`}>
          {row.phone ? (
            <a href={telHref(row.phone)} onClick={() => setStartedAt(nowMs())} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 text-[1rem] font-medium text-cream tabular-nums" data-call-tel>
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

      {below ? <div className={`mt-3 ${n !== undefined ? "pl-9" : ""}`}>{below}</div> : null}

      <div className={`mt-4 ${n !== undefined ? "pl-9" : ""}`}>
        {saved ? (
          <div className="flex flex-wrap items-center gap-3 text-[0.95rem]" data-call-saved>
            <span className="rounded-full bg-ink/8 px-3 py-1">
              {c.done[lang]}: {label}
            </span>
            {saved.status === "refused" ? <span className="text-stone">{c.refusedNote[lang]}</span> : null}
            {saved.status !== "refused" && saved.status !== "interested" ? (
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
            {buttons.map((o) => (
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
        ) : panel === "no" || panel === "lost" ? (
          <NoPanel title={panel === "lost" ? t.lostReason[lang] : c.reasonTitle[lang]} busy={busy || !minutesOk(minutes)} minutes={<MinutesField value={minutes} onChange={(v) => { setMinutes(v); setEstimated(false); }} estimated={estimated} />} onCancel={() => setPanel(null)} onSave={(extra) => void record(panel, extra)} />
        ) : panel === "when" || panel === "meeting" ? (
          <WhenPanel meeting={panel === "meeting"} busy={busy || !minutesOk(minutes)} minutes={<MinutesField value={minutes} onChange={(v) => { setMinutes(v); setEstimated(false); }} estimated={estimated} />} onCancel={() => setPanel(null)} onSave={(extra) => void record(panel === "meeting" ? "meeting_set" : "callback", extra)} />
        ) : panel === "hand" ? (
          <HandPanel closers={closers} busy={busy || !minutesOk(minutes)} minutes={<MinutesField value={minutes} onChange={(v) => { setMinutes(v); setEstimated(false); }} estimated={estimated} />} onCancel={() => setPanel(null)} onSave={(extra) => void record("interested", extra)} />
        ) : panel === "done" ? (
          <div className="grid gap-3" data-call-done>
            {<MinutesField value={minutes} onChange={(v) => { setMinutes(v); setEstimated(false); }} estimated={estimated} />}
            <div className="flex gap-2">
              <button type="button" disabled={busy || !minutesOk(minutes)} className="btn btn-solid disabled:opacity-50" onClick={() => void record("customer")}>
                {outcomeLabels.customer[lang]}
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setPanel(null)}>
                {c.cancel[lang]}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 rounded-xl border border-[#9a3b2e]/40 p-3" data-call-refuse>
            <p>{c.refusedNote[lang]}</p>
            {<MinutesField value={minutes} onChange={(v) => { setMinutes(v); setEstimated(false); }} estimated={estimated} />}
            <div className="flex gap-2">
              <button type="button" disabled={busy || !minutesOk(minutes)} className="btn btn-solid disabled:opacity-50" onClick={() => void record("do_not_call")}>
                {outcomeLabels.do_not_call[lang]}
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

/** A date and time a day or a few ahead (local time), as ISO with its offset. */
function at(daysAhead: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function WhenPanel({ meeting, busy, minutes, onCancel, onSave }: { meeting: boolean; busy: boolean; minutes: React.ReactNode; onCancel: () => void; onSave: (x: Extra) => void }) {
  const { lang } = useLang();
  const [when, setWhen] = useState<string>("");
  const [noteText, setNoteText] = useState("");
  const quick: [string, string][] = [
    [t.tomorrow[lang], at(1)],
    [t.inTwoDays[lang], at(2)],
    [t.nextWeek[lang], at(7)],
  ];
  const local = when ? new Date(when) : null;
  const inputValue = local ? new Date(local.getTime() - local.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
  return (
    <div className="grid gap-3" data-call-when>
      <p className="font-medium">{t.when[lang]}</p>
      <div className="flex flex-wrap gap-2">
        {quick.map(([label, iso]) => (
          <button
            key={label}
            type="button"
            aria-pressed={when === iso}
            onClick={() => setWhen(iso)}
            className={`min-h-10 rounded-full border px-3.5 text-[0.92rem] ${when === iso ? "border-ink bg-ink text-cream" : "border-line"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="grid gap-1 text-[0.92rem]">
        <span>{t.pickDate[lang]}</span>
        <input
          type="datetime-local"
          value={inputValue}
          onChange={(e) => setWhen(e.target.value ? new Date(e.target.value).toISOString() : "")}
          className="field"
          data-call-date
        />
      </label>
      {minutes}
      <textarea rows={2} maxLength={meeting ? 500 : 2000} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder={meeting ? c.nextStep[lang] : c.notes[lang]} aria-label={c.notes[lang]} className="field" />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!when || busy}
          className="btn btn-solid disabled:opacity-50"
          onClick={() => onSave(meeting ? { when, next_step: noteText.trim() || undefined } : { when, notes: noteText.trim() || undefined })}
        >
          {c.save[lang]}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {c.cancel[lang]}
        </button>
      </div>
    </div>
  );
}

function HandPanel({ closers, busy, minutes, onCancel, onSave }: { closers: Closer[]; busy: boolean; minutes: React.ReactNode; onCancel: () => void; onSave: (x: Extra) => void }) {
  const { lang } = useLang();
  // The closer with the fewest places is not known here; the first is picked, the caller changes it.
  const [closer, setCloser] = useState(closers[0]?.user_id ?? "");
  const [noteText, setNoteText] = useState("");
  if (!closers.length)
    return (
      <div className="grid gap-3" data-call-hand>
        <p className="text-stone">{t.noClosers[lang]}</p>
        <button type="button" className="btn btn-quiet justify-self-start" onClick={onCancel}>
          {c.cancel[lang]}
        </button>
      </div>
    );
  return (
    <div className="grid gap-3" data-call-hand>
      <p className="font-medium">{t.pickCloser[lang]}</p>
      <div className="flex flex-wrap gap-2">
        {closers.map((x) => (
          <button
            key={x.user_id}
            type="button"
            aria-pressed={closer === x.user_id}
            onClick={() => setCloser(x.user_id)}
            data-closer={x.user_id}
            className={`min-h-10 rounded-full border px-3.5 text-[0.92rem] ${closer === x.user_id ? "border-ink bg-ink text-cream" : "border-line"}`}
          >
            {x.display_name}
          </button>
        ))}
      </div>
      {minutes}
      <textarea rows={3} maxLength={2000} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder={t.handNote[lang]} aria-label={t.handNote[lang]} className="field" />
      <div className="flex gap-2">
        <button type="button" disabled={!closer || busy} className="btn btn-solid disabled:opacity-50" onClick={() => onSave({ closer_id: closer, notes: noteText.trim() || undefined })}>
          {t.handOver[lang]}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {c.cancel[lang]}
        </button>
      </div>
    </div>
  );
}

function NoPanel({
  title,
  busy,
  minutes,
  onCancel,
  onSave,
}: {
  title: string;
  busy: boolean;
  minutes: React.ReactNode;
  onCancel: () => void;
  onSave: (x: { no_reason: string; next_step?: string; notes?: string }) => void;
}) {
  const { lang } = useLang();
  const [reason, setReason] = useState("");
  const [other, setOther] = useState(false);
  const [noteText, setNoteText] = useState("");
  const ok = reason.trim().length >= 2;
  return (
    <div className="grid gap-3" data-call-no>
      <p className="font-medium">{title}</p>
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
      {minutes}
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

export function DiscoveryForm({ placeId, preview }: { placeId: string; preview: boolean }) {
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
