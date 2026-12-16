"use client";

import { useMemo, useState } from "react";
import type { CallLogRow, CallRole } from "@/lib/db/types";
import { periodStart, personStats, rate, talkLabel, teamCopy as t, type Period, type PersonStats } from "@/lib/internal/calls/team";
import { useLang } from "@/lib/i18n/lang";

/**
 * Each person's numbers for today, the last 7 or the last 30 days (docs/call-list.md "The team"):
 * cold callers by calls, reached, call-backs, places handed over and the rate of calls that
 * turned into interest; closers by places received, meetings, sales, lost and the rate of
 * handed places that became sales. A caller or closer sees only their own line.
 */
type Log = Pick<CallLogRow, "called_at" | "outcome" | "created_by" | "closer_id"> & Partial<Pick<CallLogRow, "talk_seconds">>;
type Member = { user_id: string; display_name: string; role: CallRole; active: boolean };

export function TeamNumbers({ logs, team, manager, me }: { logs: Log[]; team: Member[]; manager: boolean; me: string }) {
  const { lang } = useLang();
  const [period, setPeriod] = useState<Period>("today");
  const stats = useMemo(() => {
    const all = personStats(logs, team, periodStart(period));
    return manager ? all : all.filter((p) => p.user_id === me);
  }, [logs, team, period, manager, me]);
  // The manager shows among the callers only on days they called themselves.
  const callers = stats.filter((p) => p.role === "caller" || (p.role !== "closer" && p.calls > 0) || (!manager && p.role !== "closer"));
  const closers = stats.filter((p) => p.role === "closer" || p.received > 0 || p.won > 0 || p.meetings > 0);
  const pct = (n: number | null) => (n === null ? t.noRate[lang] : lang === "tr" ? `%${n}` : `${n}%`);
  const sum = (rows: PersonStats[], k: keyof PersonStats) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const talk = (p: Pick<PersonStats, "talkSeconds">) => talkLabel(p.talkSeconds, lang);
  const avg = (secs: number, n: number) => (n ? talkLabel(secs / n, lang) : t.noRate[lang]);

  return (
    <section className="mx-auto w-full max-w-[56rem] px-4 lg:mx-0 lg:px-0 pt-6 sm:px-6 sm:pt-8" data-team-numbers>
      <h1 className="text-[clamp(1.6rem,6vw,2.2rem)] leading-tight font-medium">{manager ? t.numbersTitle[lang] : t.myNumbersTitle[lang]}</h1>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t.numbersTitle[lang]}>
        {(Object.keys(t.periods) as Period[]).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={period === p}
            onClick={() => setPeriod(p)}
            data-period={p}
            className={`min-h-10 rounded-full border px-4 text-[0.92rem] ${period === p ? "border-ink bg-ink text-cream" : "border-line hover:border-ink/40"}`}
          >
            {t.periods[p][lang]}
          </button>
        ))}
      </div>

      {callers.length ? (
        <Table
          title={t.callers[lang]}
          cols={[t.calls[lang], t.reached[lang], t.talk[lang], t.avgTalk[lang], t.callbacks[lang], t.interested[lang], t.toInterest[lang]]}
          rows={callers.map((p) => ({
            id: p.user_id,
            name: p.name,
            cells: [p.calls, p.reached, talk(p), avg(p.talkSeconds, p.talked), p.callbacks, p.interested, pct(rate(p.interested, p.calls))],
          }))}
          total={
            manager && callers.length > 1
              ? [
                  sum(callers, "calls"),
                  sum(callers, "reached"),
                  talkLabel(sum(callers, "talkSeconds"), lang),
                  avg(sum(callers, "talkSeconds"), sum(callers, "talked")),
                  sum(callers, "callbacks"),
                  sum(callers, "interested"),
                  pct(rate(sum(callers, "interested"), sum(callers, "calls"))),
                ]
              : null
          }
          totalLabel={t.totals[lang]}
          personLabel={t.person[lang]}
        />
      ) : null}
      {closers.length ? (
        <Table
          title={t.closers[lang]}
          cols={[t.received[lang], t.calls[lang], t.talk[lang], t.meetings[lang], t.won[lang], t.lost[lang], t.winRate[lang]]}
          rows={closers.map((p) => ({ id: p.user_id, name: p.name, cells: [p.received, p.calls, talk(p), p.meetings, p.won, p.lost, pct(rate(p.won, p.received))] }))}
          total={
            manager && closers.length > 1
              ? [
                  sum(closers, "received"),
                  sum(closers, "calls"),
                  talkLabel(sum(closers, "talkSeconds"), lang),
                  sum(closers, "meetings"),
                  sum(closers, "won"),
                  sum(closers, "lost"),
                  pct(rate(sum(closers, "won"), sum(closers, "received"))),
                ]
              : null
          }
          totalLabel={t.totals[lang]}
          personLabel={t.person[lang]}
        />
      ) : null}
    </section>
  );
}

function Table({
  title,
  cols,
  rows,
  total,
  totalLabel,
  personLabel,
}: {
  title: string;
  cols: string[];
  rows: { id: string; name: string; cells: (number | string)[] }[];
  total: (number | string)[] | null;
  totalLabel: string;
  personLabel: string;
}) {
  return (
    <div className="mt-6">
      <h2 className="text-[1.1rem] font-medium">{title}</h2>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[34rem] border-collapse text-[0.92rem]">
          <thead>
            <tr className="border-b border-line text-left text-[0.8rem] text-stone">
              <th scope="col" className="px-4 py-2.5 font-normal">
                {personLabel}
              </th>
              {cols.map((c) => (
                <th key={c} scope="col" className="px-3 py-2.5 text-right font-normal">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line/70 last:border-0" data-person={r.name}>
                <th scope="row" className="px-4 py-2.5 text-left font-medium">
                  {r.name}
                </th>
                {r.cells.map((v, i) => (
                  <td key={i} className="px-3 py-2.5 text-right tabular-nums">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
            {total ? (
              <tr className="border-t border-line bg-cream/70">
                <th scope="row" className="px-4 py-2.5 text-left font-medium">
                  {totalLabel}
                </th>
                {total.map((v, i) => (
                  <td key={i} className="px-3 py-2.5 text-right font-medium tabular-nums">
                    {v}
                  </td>
                ))}
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
