"use client";

import Link from "next/link";
import type { CallLeadStatus } from "@/lib/db/types";
import { callsCopy as c, statusLabels } from "@/lib/internal/calls/copy";
import type { Week } from "@/lib/internal/calls/summary";
import { useLang } from "@/lib/i18n/lang";

const allSearches = 81 * 7; // provinces × categories (engine/calls/areas.py)

/** The weekly sales log (docs/call-list.md): figures per week, the top reasons for a "no", all places by status. */
export function CallSummary({
  weeks,
  pipeline,
  usage,
  searchesDone,
}: {
  weeks: Week[];
  pipeline: Record<CallLeadStatus, number>;
  usage: { month: string; details_count: number } | null;
  searchesDone: number;
}) {
  const { lang } = useLang();
  const date = (d: string) => new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const figures = (w: Week): [string, number][] => [
    [c.calls[lang], w.calls],
    [c.reached[lang], w.reached],
    [c.meetings[lang], w.meetings],
    [c.customers[lang], w.customers],
  ];
  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 pt-8 pb-16 sm:px-6 sm:pt-12" data-call-summary>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[clamp(1.6rem,6vw,2.2rem)] leading-tight font-medium">{c.summaryTitle[lang]}</h1>
        <div className="flex flex-wrap gap-4 text-[0.95rem]">
          <Link href="/internal/calls" className="text-link">
            {c.toList[lang]}
          </Link>
          <a href="/api/internal/calls/export" className="text-link" download>
            {c.csv[lang]}
          </a>
        </div>
      </header>

      {weeks.length === 0 ? <p className="mt-8 text-stone">{c.noCalls[lang]}</p> : null}
      <ol className="mt-8 grid gap-4">
        {weeks.map((w) => (
          <li key={w.start} className="rounded-2xl border border-line bg-cream p-5" data-week={w.start}>
            <h2 className="text-[1.1rem] font-medium">{c.week[lang].replace("{d}", date(w.start))}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {figures(w).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/60 px-4 py-3">
                  <dt className="text-[0.85rem] text-stone">{k}</dt>
                  <dd className="mt-1 text-[1.6rem] leading-none font-medium tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-5 text-[0.95rem] font-medium">{c.topReasons[lang]}</h3>
            {w.reasons.length ? (
              <ol className="mt-2 grid gap-1 text-[0.95rem]">
                {w.reasons.map((r) => (
                  <li key={r.reason} className="flex justify-between gap-4 border-b border-line/60 py-1.5 last:border-0">
                    <span>{r.reason}</span>
                    <span className="text-stone tabular-nums">{r.count}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-[0.92rem] text-stone">{c.noReasons[lang]}</p>
            )}
          </li>
        ))}
      </ol>

      <section className="mt-10 grid gap-3">
        <h2 className="text-[1.1rem] font-medium">{c.pipeline[lang]}</h2>
        <ul className="flex flex-wrap gap-2 text-[0.92rem]">
          {(Object.keys(statusLabels) as CallLeadStatus[]).map((s) => (
            <li key={s} className="rounded-full border border-line px-3.5 py-1.5">
              {statusLabels[s][lang]} <span className="ml-1 font-medium tabular-nums">{pipeline[s] ?? 0}</span>
            </li>
          ))}
        </ul>
        <p className="text-[0.92rem] text-stone">
          {c.searches[lang].replace("{done}", String(searchesDone)).replace("{all}", String(allSearches))}
          {usage ? ` · ${c.quota[lang].replace("{used}", String(usage.details_count)).replace("{cap}", "950")} (${usage.month})` : ""}
        </p>
      </section>
    </div>
  );
}
