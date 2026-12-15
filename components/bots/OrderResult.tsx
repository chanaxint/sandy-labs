"use client";

import { Fragment, useMemo, useState } from "react";
import { orderCopy, resultCopy as c } from "@/lib/bots/orders/copy";
import type { OrderResult, OrderRow } from "@/lib/bots/orders/result";
import type { Lang } from "@/lib/i18n/types";
import { useLang } from "@/lib/i18n/lang";

type Filter = keyof typeof c.filters;

const nf = (lang: Lang, digits = 0) => new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const money = (lang: Lang, n: number) => `${nf(lang, 0).format(Math.round(n))} TL`;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const monthName = (lang: Lang, m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

const matches = (r: OrderRow, f: Filter) =>
  f === "all"
    ? true
    : f === "order"
      ? (r.order ?? 0) > 0
      : f === "data"
        ? Boolean(r.flags?.includes("not_enough_data"))
        : Boolean(r.flags?.includes(f));

/**
 * One order calculation as the engine returned it (lib/bots/orders/result.ts): the totals, the
 * short note, what to check, how right it would have been on their own past, and the table with
 * every product's arithmetic under "Why this much?". Downloads as .xlsx (written here).
 */
export function OrderResultView({ result }: { result: OrderResult }) {
  const { lang } = useLang();
  const o = result.orders;
  const t = o.totals;
  const [filter, setFilter] = useState<Filter>("order");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const boost = o.settings.boost_pct > 0;
  const n = nf(lang, 1);

  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(lang === "tr" ? "tr-TR" : "en-GB");
    return o.rows.filter((r) => matches(r, filter) && (!q || `${r.code} ${r.name}`.toLocaleLowerCase(lang === "tr" ? "tr-TR" : "en-GB").includes(q)));
  }, [o.rows, filter, query, lang]);
  const count = (f: Filter) => o.rows.filter((r) => matches(r, f)).length;

  const download = async () => {
    const { writeXlsx } = await import("@/lib/bots/orders/xlsx");
    const head = [c.cols.product[lang], "Kod / Code", c.cols.onHand[lang], c.cols.incoming[lang], c.cols.monthly[lang], "Emniyet / Safety", "İhtiyaç / Need", c.cols.order[lang]];
    if (boost) head.push(fill(c.cols.boost[lang], { pct: o.settings.boost_pct }));
    head.push("Birim maliyet / Unit cost", c.cols.value[lang], "Yöntem / Method", "Uyarı / Flags");
    const body = o.rows.map((r) => {
      const row: (string | number | null)[] = [r.name, r.code, r.on_hand, r.incoming, r.monthly ?? null, r.safety ?? null, r.need ?? null, r.order ?? null];
      if (boost) row.push(r.order_boost ?? null);
      row.push(r.unit_cost ?? null, r.value ?? null, c.methods[r.method][lang], (r.flags ?? []).map((f) => c.flags[f][lang]).join(", "));
      return row;
    });
    const notes: (string | number | null)[][] = [[c.warnings[lang]], ...(result.warnings ?? []).map((w) => [w]), [], [c.note[lang]], ...o.note.map((l) => [l]), [], [c.backtest[lang]]];
    const b = o.backtest;
    if (b.possible && b.wape !== null) {
      notes.push([fill(c.backtestScore[lang], { wape: b.wape, naive: b.naive_wape ?? "–" })]);
      notes.push(["Kod / Code", c.cols.product[lang], "Gerçek / Actual", "Tahmin / Forecast", "Sapma % / Miss %"]);
      for (const p of b.per_product) notes.push([p.code, p.name, p.actual, p.forecast, p.wape]);
    } else notes.push([c.backtestNo[lang]]);
    const bytes = writeXlsx([
      { name: lang === "tr" ? "Öneri" : "Suggestion", rows: [head, ...body], widths: [30, 14, 10, 10, 14, 12, 12, 12, 14, 14, 14, 36, 36] },
      { name: lang === "tr" ? "Uyarılar ve doğruluk" : "Checks and accuracy", rows: notes, widths: [60, 30, 14, 14, 14] },
    ]);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `siparis-onerisi-${o.made_on}.xlsx`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const b = o.backtest;
  return (
    <div data-order-result className="grid gap-8 border-t border-line pt-6">
      <div className="grid gap-1 text-[0.88rem] text-stone">
        <p>{fill(c.madeOn[lang], { date: new Date(`${o.made_on}T00:00:00Z`).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) })}</p>
        {o.data.first_month && o.data.last_month ? (
          <p>{fill(c.dataSpan[lang], { from: monthName(lang, o.data.first_month), to: monthName(lang, o.data.last_month), n: o.data.months })}</p>
        ) : null}
        <p>{fill(c.settings[lang], { lead: o.settings.lead_days, moq: o.settings.moq, pack: o.settings.pack, service: o.settings.service })}</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        <Figure label={c.toOrder[lang]} value={nf(lang).format(t.to_order)} />
        <Figure
          label={c.orderValue[lang]}
          value={money(lang, t.order_value)}
          note={[t.unpriced ? fill(c.unpriced[lang], { n: t.unpriced }) : null, boost && t.order_value_boost !== null ? `${fill(c.withBoost[lang], { pct: o.settings.boost_pct })}: ${money(lang, t.order_value_boost)}` : null].filter(Boolean).join(" · ")}
        />
        <Figure label={c.atRisk[lang]} value={nf(lang).format(t.at_risk)} />
        <Figure
          label={`${c.dead[lang]} / ${c.excess[lang].toLocaleLowerCase(lang === "tr" ? "tr-TR" : "en-GB")}`}
          value={`${nf(lang).format(t.dead)} / ${nf(lang).format(t.excess)}`}
          note={t.dead_value + t.excess_value > 0 ? fill(c.tiedUp[lang], { value: money(lang, t.dead_value + t.excess_value) }) : undefined}
        />
      </dl>

      <section className="grid gap-2">
        <h4 className="font-medium">{c.note[lang]}</h4>
        {o.note.length ? (
          <>
            <ul data-order-note className="grid gap-1.5">
              {o.note.map((l) => (
                <li key={l} className="flex gap-3">
                  <span aria-hidden className="text-stone">—</span>
                  <span>{l}</span>
                </li>
              ))}
            </ul>
            <p className="text-[0.8rem] text-stone">{c.noteHow[lang]}</p>
          </>
        ) : (
          <p className="text-[0.92rem] text-stone">{c.noNote[lang]}</p>
        )}
      </section>

      {result.warnings?.length || o.quality.dropped_columns.length ? (
        <section className="grid gap-2">
          <h4 className="font-medium">{c.warnings[lang]}</h4>
          <ul className="flex flex-wrap gap-2 text-[0.88rem]">
            {(result.warnings ?? []).map((w) => (
              <li key={w} className="rounded-2xl bg-[#f6e3d4] px-3 py-1.5 text-[#7a3a1a]">
                {w}
              </li>
            ))}
          </ul>
          {o.quality.dropped_columns.length ? (
            <p className="text-[0.85rem] text-stone">
              {fill(orderCopy.droppedCols[lang], { cols: o.quality.dropped_columns.join(", ") })}
            </p>
          ) : null}
        </section>
      ) : null}

      <section data-order-backtest className="grid gap-2 rounded-2xl bg-beige/50 px-5 py-4">
        <h4 className="font-medium">{c.backtest[lang]}</h4>
        {b.possible && b.wape !== null ? (
          <>
            <p className="text-[0.92rem] text-ink/80">{fill(c.backtestHow[lang], { n: b.months.length })}</p>
            <p>{fill(c.backtestScore[lang], { wape: n.format(b.wape), naive: b.naive_wape === null ? "–" : n.format(b.naive_wape) })}</p>
            <p className="text-[0.92rem]">
              {b.naive_wape !== null && b.wape < b.naive_wape ? c.backtestBetter[lang] : c.backtestWorse[lang]} {fill(c.backtestWithin[lang], { k: b.within_20, n: b.products })}
            </p>
          </>
        ) : (
          <p className="text-[0.92rem]">{c.backtestNo[lang]}</p>
        )}
      </section>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-medium">{c.table[lang]}</h4>
          <button type="button" data-order-download className="btn btn-quiet" onClick={() => void download()}>
            {c.download[lang]}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={c.table[lang]}>
          {(Object.keys(c.filters) as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              data-order-filter={f}
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1 text-[0.86rem] transition-colors ${filter === f ? "border-ink bg-ink text-cream" : "border-line hover:border-ink/40"}`}
            >
              {c.filters[f][lang]} <span className="opacity-60">{count(f)}</span>
            </button>
          ))}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={c.search[lang]}
            aria-label={c.search[lang]}
            className="ml-auto w-full rounded-full border border-line bg-white px-4 py-1.5 text-[0.9rem] sm:w-56"
          />
        </div>
        {o.truncated ? <p className="text-[0.85rem] text-stone">{c.truncated[lang]}</p> : null}

        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[40rem] border-collapse text-[0.9rem]">
            <thead>
              <tr className="border-b border-line text-left text-[0.8rem] text-stone">
                <th scope="col" className="px-4 py-2.5 font-normal">{c.cols.product[lang]}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-normal">{c.cols.onHand[lang]}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-normal">{c.cols.incoming[lang]}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-normal">{c.cols.monthly[lang]}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-normal">{c.cols.order[lang]}</th>
                {boost ? <th scope="col" className="px-3 py-2.5 text-right font-normal">{fill(c.cols.boost[lang], { pct: o.settings.boost_pct })}</th> : null}
                <th scope="col" className="px-4 py-2.5 text-right font-normal">{c.cols.value[lang]}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((r) => {
                  const isOpen = open === r.code;
                  return (
                    <Fragment key={r.code}>
                      <tr data-order-row={r.code} className="border-b border-line/70 align-top">
                        <td className="px-4 py-3">
                          <button type="button" className="text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.code)}>
                            <span className="font-medium">{r.name || r.code}</span>
                            <span className="block text-[0.8rem] text-stone">{r.code}</span>
                            <span className="mt-1 flex flex-wrap gap-1">
                              {(r.flags ?? []).map((f) => (
                                <span key={f} data-flag={f} className={`rounded-full px-2 py-0.5 text-[0.74rem] ${f === "risk" || f === "dead" ? "bg-[#f6e3d4] text-[#7a3a1a]" : "bg-beige text-ink/75"}`}>
                                  {c.flags[f][lang]}
                                </span>
                              ))}
                            </span>
                            <span className="mt-1 block text-[0.8rem] underline decoration-line underline-offset-4">{c.why[lang]}</span>
                          </button>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{n.format(r.on_hand)}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{r.incoming ? n.format(r.incoming) : "–"}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{r.monthly !== undefined ? n.format(r.monthly) : "–"}</td>
                        <td className="px-3 py-3 text-right font-medium tabular-nums">{r.order !== undefined ? nf(lang).format(r.order) : "–"}</td>
                        {boost ? <td className="px-3 py-3 text-right tabular-nums">{r.order_boost !== undefined ? nf(lang).format(r.order_boost) : "–"}</td> : null}
                        <td className="px-4 py-3 text-right tabular-nums">{r.value ? money(lang, r.value) : "–"}</td>
                      </tr>
                      {isOpen ? (
                        <tr className="border-b border-line/70 bg-beige/30">
                          <td colSpan={boost ? 7 : 6} className="px-4 py-4">
                            <Why row={r} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={boost ? 7 : 6} className="px-4 py-6 text-stone">
                    {c.noRows[lang]}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="grid content-start gap-1">
      <dt className="text-[0.85rem] text-stone">{label}</dt>
      <dd className="text-[1.6rem] leading-tight font-medium tabular-nums">{value}</dd>
      {note ? <dd className="text-[0.82rem] text-stone">{note}</dd> : null}
    </div>
  );
}

/** Every step of one product's arithmetic, in the order it was done. */
function Why({ row: r }: { row: OrderRow }) {
  const { lang } = useLang();
  const n = nf(lang, 2);
  const s = c.steps;
  const w = r.why;
  return (
    <div data-order-why className="grid max-w-[52rem] gap-3 text-[0.9rem] leading-relaxed">
      <p className="font-medium">{c.methods[r.method][lang]}</p>
      {w ? (
        <ol className="grid list-decimal gap-2 pl-5">
          <li>
            {s.last3[lang]}:
            <ul className="mt-1 grid gap-0.5">
              {w.last3.map((m) => (
                <li key={m.month}>
                  {monthName(lang, m.month)}:{" "}
                  {m.index !== undefined && m.deseasonalised !== undefined
                    ? fill(s.deseason[lang], { qty: n.format(m.qty), index: nf(lang, 3).format(m.index), d: n.format(m.deseasonalised) })
                    : m.weight !== undefined
                      ? fill(s.weight[lang], { qty: n.format(m.qty), w: m.weight })
                      : n.format(m.qty)}
                </li>
              ))}
            </ul>
            <p className="mt-1">{fill(s.base[lang], { base: n.format(w.base) })}</p>
          </li>
          <li>
            {fill(s.horizon[lang], { days: w.horizon_days, lead: w.lead_days })}:
            <ul className="mt-1 grid gap-0.5">
              {w.horizon.map((h) => (
                <li key={h.month}>{fill(s.horizonLine[lang], { month: monthName(lang, h.month), days: h.days, forecast: n.format(h.forecast), qty: n.format(h.qty) })}</li>
              ))}
            </ul>
            {r.expected !== undefined ? <p className="mt-1">= {n.format(r.expected)}</p> : null}
          </li>
          {r.safety !== undefined ? (
            <li>{fill(s.safety[lang], { z: n.format(w.z), sigma: n.format(w.sigma), season: nf(lang, 3).format(w.season_lead), lead: w.lead_days, safety: n.format(r.safety) })}</li>
          ) : null}
          {r.need !== undefined && r.expected !== undefined && r.safety !== undefined ? (
            <li>{fill(s.need[lang], { expected: n.format(r.expected), safety: n.format(r.safety), need: n.format(r.need) })}</li>
          ) : null}
          {r.raw !== undefined && r.need !== undefined ? (
            <li>
              {fill(s.raw[lang], { need: n.format(r.need), onHand: n.format(r.on_hand), incoming: n.format(r.incoming), raw: n.format(r.raw) })}
              {r.raw <= 0 ? ` · ${s.zero[lang]}` : null}
            </li>
          ) : null}
          {r.order !== undefined && r.raw !== undefined && r.raw > 0 ? <li>{fill(s.rounded[lang], { moq: w.moq, pack: w.pack, order: nf(lang).format(r.order) })}</li> : null}
          {r.unit_cost !== undefined && r.cost_source && r.value !== undefined ? (
            <li>{fill(s.cost[lang], { cost: money(lang, r.unit_cost), source: s.costSource[r.cost_source][lang], value: money(lang, r.value) })}</li>
          ) : null}
        </ol>
      ) : null}
      {r.cover_days !== undefined ? <p className="text-stone">{fill(s.cover[lang], { days: nf(lang).format(r.cover_days) })}</p> : null}
    </div>
  );
}
