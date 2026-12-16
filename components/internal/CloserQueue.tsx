"use client";

import Link from "next/link";
import { useState } from "react";
import { DiscoveryForm, PlacesFooter, Row } from "@/components/internal/CallList";
import { MyDay } from "@/components/internal/InternalShell";
import { callsCopy as c, closerOutcomes, discoveryFields, excelAnswers, excelQuestion, outcomeLabels, outcomes, statusLabels } from "@/lib/internal/calls/copy";
import type { PlaceHistory } from "@/lib/internal/calls/history";
import { roleLabels, talkLabel, teamCopy as t } from "@/lib/internal/calls/team";
import type { Places, TodayRow } from "@/lib/internal/calls/today";
import type { CallRole } from "@/lib/db/types";
import { useLang } from "@/lib/i18n/lang";

/**
 * The closer queue and a place's page (docs/call-list.md "The team"): the places handed to a
 * closer (the manager sees everyone's), each with who handed it over and every call and note so
 * far. Names and numbers are fetched live only when asked (each place counts against the month)
 * and stay in this page's memory.
 */
type Names = Record<string, { name: string; role: CallRole }>;
type Fetch = { state: "idle" } | { state: "busy" } | { state: "ok"; rows: Record<string, TodayRow>; places: Places } | { state: "error"; code: string };

function when(iso: string, lang: "en" | "tr") {
  return new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(new Date(iso));
}

function useDetails(preview?: Places) {
  const [load, setLoad] = useState<Fetch>(preview ? { state: "ok", rows: Object.fromEntries(preview.rows.map((r) => [r.place_id, r])), places: preview } : { state: "idle" });
  const fetchDetails = async (ids: string[]) => {
    setLoad({ state: "busy" });
    try {
      const res = await fetch("/api/internal/calls/places", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }), cache: "no-store" });
      const body = (await res.json().catch(() => null)) as (Places & { error?: string }) | null;
      if (!res.ok || !body?.rows) return setLoad({ state: "error", code: body?.error ?? "failed" });
      setLoad({ state: "ok", rows: Object.fromEntries(body.rows.map((r) => [r.place_id, r])), places: body });
    } catch {
      setLoad({ state: "error", code: "failed" });
    }
  };
  return { load, fetchDetails };
}

function FetchBar({ load, onFetch, count }: { load: Fetch; onFetch: () => void; count: number }) {
  const { lang } = useLang();
  if (!count) return null;
  return (
    <div className="mt-5 grid gap-2 rounded-2xl border border-line bg-cream p-4" data-fetch-bar>
      {load.state === "ok" ? (
        <p className={`text-[0.92rem] ${load.places.quota.stopped ? "text-[#9a3b2e]" : "text-stone"}`}>
          {load.places.quota.stopped ? c.stopped[lang].replace("{cap}", String(load.places.quota.cap)) : c.quota[lang].replace("{used}", String(load.places.quota.used)).replace("{cap}", String(load.places.quota.cap))}
        </p>
      ) : (
        <>
          <button type="button" className="btn btn-solid justify-self-start disabled:opacity-50" disabled={load.state === "busy"} onClick={onFetch} data-fetch-details>
            {load.state === "busy" ? t.fetching[lang] : t.fetchDetails[lang]}
          </button>
          <p className="text-[0.88rem] text-stone">{t.fetchNote[lang]}</p>
          {load.state === "error" ? (
            <p className="text-[0.92rem] text-[#9a3b2e]" role="alert">
              {load.code === "engine_closed" ? c.notConfigured[lang] : c.failed[lang]}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

/** Every call and note on a place, oldest first, with who made it. */
export function History({ item, names, compact }: { item: PlaceHistory; names: Names; compact?: boolean }) {
  const { lang } = useLang();
  const who = (id: string | null) => (id ? (names[id]?.name ?? "?") : "?");
  const entries = [
    ...item.logs.map((l) => ({ at: l.called_at, key: `l${l.id}`, log: l, note: null })),
    ...item.notes.map((n) => ({ at: n.noted_at, key: `n${n.id}`, log: null, note: n })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const shown = compact ? entries.slice(-4) : entries;
  if (!entries.length) return null;
  return (
    <ol className="grid gap-2 border-l-2 border-line pl-3 text-[0.9rem]" data-history>
      {shown.map((e) => (
        <li key={e.key}>
          <p className="text-[0.8rem] text-stone">
            {when(e.at, lang)} · {who(e.log ? e.log.created_by : e.note!.created_by)}
            {e.log?.role ? ` (${roleLabels[e.log.role][lang]})` : ""}
          </p>
          {e.log ? (
            <p>
              <span className="font-medium">{outcomeLabels[e.log.outcome][lang]}</span>
              {e.log.outcome === "interested" && e.log.closer_id ? ` · ${t.handedTo[lang].replace("{name}", who(e.log.closer_id))}` : ""}
              {typeof e.log.talk_seconds === "number" ? ` · ${talkLabel(e.log.talk_seconds, lang)}` : ""}
              {e.log.callback_at ? ` · ${when(e.log.callback_at, lang)}` : ""}
              {e.log.no_reason ? ` · ${e.log.no_reason}` : ""}
              {e.log.next_step ? ` · ${e.log.next_step}` : ""}
              {e.log.notes ? <span className="mt-0.5 block whitespace-pre-line text-ink/85">“{e.log.notes}”</span> : null}
            </p>
          ) : (
            <dl className="grid gap-0.5">
              <dt className="font-medium">{c.discoveryTitle[lang]}</dt>
              {discoveryFields.map((f) =>
                e.note![f.id] ? (
                  <dd key={f.id}>
                    <span className="text-stone">{f.label[lang]}:</span> {e.note![f.id]}
                  </dd>
                ) : null,
              )}
              {e.note!.can_export_excel ? (
                <dd>
                  <span className="text-stone">{excelQuestion[lang]}</span> {excelAnswers.find((a) => a.id === e.note!.can_export_excel)?.label[lang]}
                </dd>
              ) : null}
            </dl>
          )}
        </li>
      ))}
    </ol>
  );
}

export function CloserQueue({ items, names, manager, preview }: { items: PlaceHistory[]; names: Names; manager: boolean; preview?: Places }) {
  const { lang } = useLang();
  const { load, fetchDetails } = useDetails(preview);
  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:mx-0 lg:px-0" data-closer-queue>
      <h1 className="text-[clamp(1.6rem,6vw,2.2rem)] leading-tight font-medium">{t.queueTitle[lang]}</h1>
      <MyDay />
      {!items.length ? <p className="mt-6 text-stone">{manager ? t.queueAllEmpty[lang] : t.queueEmpty[lang]}</p> : null}
      <FetchBar load={load} count={items.length} onFetch={() => void fetchDetails(items.map((i) => i.lead.place_id))} />
      <ol className="mt-6 grid gap-4">
        {items.map((item) => {
          const fetched = load.state === "ok" ? load.rows[item.lead.place_id] : undefined;
          const handed = [...item.logs].reverse().find((l) => l.outcome === "interested");
          const below = (
            <div className="grid gap-2">
              <p className="flex flex-wrap gap-x-3 gap-y-1 text-[0.88rem] text-stone">
                {item.lead.status === "meeting" && item.lead.callback_at ? null : <span>{statusLabels[item.lead.status][lang]}</span>}
                {item.lead.status === "meeting" && item.lead.callback_at ? <span className="text-ink">{t.meetingAt[lang].replace("{when}", when(item.lead.callback_at, lang))}</span> : null}
                {item.lead.status !== "meeting" && item.lead.callback_at ? <span className="text-ink">{t.callbackAt[lang].replace("{when}", when(item.lead.callback_at, lang))}</span> : null}
                {handed?.created_by ? <span>{t.from[lang].replace("{name}", names[handed.created_by]?.name ?? "?")}</span> : null}
                {manager && item.lead.closer_id ? <span>{t.closerOf[lang].replace("{name}", names[item.lead.closer_id]?.name ?? "?")}</span> : null}
                <Link href={`/internal/calls/place/${encodeURIComponent(item.lead.place_id)}`} className="text-link">
                  {t.history[lang]}
                </Link>
              </p>
              <History item={item} names={names} compact />
            </div>
          );
          const row: TodayRow = fetched ?? { place_id: item.lead.place_id, province: item.lead.province, category: item.lead.category, status: item.lead.status, name: null };
          return fetched || load.state !== "ok" ? (
            <Row key={item.lead.place_id} row={{ ...row, name: row.name ?? `${item.lead.province} · ${item.lead.category}` }} preview={Boolean(preview)} buttons={closerOutcomes} below={below} />
          ) : null;
        })}
      </ol>
      <PlacesFooter />
    </div>
  );
}

/** One place: its details on request and its whole history; the member's buttons under it. */
export function PlaceView({ item, names, role, closers, preview }: { item: PlaceHistory; names: Names; role: CallRole; closers: { user_id: string; display_name: string }[]; preview?: Places }) {
  const { lang } = useLang();
  const { load, fetchDetails } = useDetails(preview);
  const fetched = load.state === "ok" ? load.rows[item.lead.place_id] : undefined;
  const closerStage = ["interested", "meeting", "customer", "lost"].includes(item.lead.status);
  const buttons = role === "closer" || (role === "manager" && closerStage) ? closerOutcomes : outcomes;
  const row: TodayRow = fetched ?? { place_id: item.lead.place_id, province: item.lead.province, category: item.lead.category, status: item.lead.status, name: `${item.lead.province} · ${item.lead.category}` };
  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:mx-0 lg:px-0" data-place-view>
      <h1 className="text-[clamp(1.4rem,5vw,1.9rem)] leading-tight font-medium">{fetched?.name ?? `${item.lead.province} · ${item.lead.category}`}</h1>
      <p className="mt-1 text-stone">{statusLabels[item.lead.status][lang]}</p>
      <FetchBar load={load} count={1} onFetch={() => void fetchDetails([item.lead.place_id])} />
      {item.lead.status !== "refused" ? (
        <ol className="mt-6">
          <Row row={row} preview={Boolean(preview)} buttons={buttons} closers={closers} />
        </ol>
      ) : null}
      <section className="mt-8 grid gap-3">
        <h2 className="text-[1.1rem] font-medium">{t.timeline[lang]}</h2>
        <History item={item} names={names} />
        {item.lead.status === "meeting" || item.lead.status === "interested" ? <DiscoveryForm placeId={item.lead.place_id} preview={Boolean(preview)} /> : null}
      </section>
      <PlacesFooter />
    </div>
  );
}
