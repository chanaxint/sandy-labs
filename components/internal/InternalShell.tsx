"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { InternalNav, type InternalPage } from "@/components/internal/InternalNav";
import type { CallRole } from "@/lib/db/types";
import type { Board, BoardPeriod, BoardRow } from "@/lib/internal/calls/board";
import { roleLabels, talkLabel, teamCopy as t } from "@/lib/internal/calls/team";
import { useLang } from "@/lib/i18n/lang";

/**
 * Every call-team page (docs/call-list.md "The team"): the team's leaderboard on the left
 * (most calls first, today or this week; a strip that opens on phones), the page on the right.
 * The board refreshes every minute and whenever a call is saved (the "calls:saved" event).
 * `preview`: the Studio's made-up board, never fetched.
 */
type BoardState = { board: Board; me: string; mine: BoardRow | null; refresh: () => void };
const BoardContext = createContext<BoardState | null>(null);
export const useBoard = () => useContext(BoardContext);

/** Tells the board a call was saved (CallList, CloserQueue). */
export const callSaved = () => window.dispatchEvent(new Event("calls:saved"));

export function InternalShell({
  role,
  current,
  me,
  board: initial,
  preview,
  children,
}: {
  role: CallRole;
  current: InternalPage;
  me: string;
  board: Board;
  /** The Studio's made-up boards (today and week), never fetched. */
  preview?: { today: Board; week: Board };
  children: React.ReactNode;
}) {
  const [board, setBoard] = useState(initial);
  // The member's own line for today, kept while the board shows the week.
  const [mine, setMine] = useState<BoardRow | null>(() => initial.rows.find((r) => r.user_id === me) ?? null);
  const refresh = useCallback(
    async (period: BoardPeriod = board.period) => {
      if (preview) return setBoard(preview[period]);
      try {
        const res = await fetch(`/api/internal/calls/board?period=${period}`, { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as Board;
        setBoard(next);
        if (next.period === "today") setMine(next.rows.find((r) => r.user_id === me) ?? null);
      } catch {
        // The last board stays until the next try.
      }
    },
    [board.period, preview, me],
  );
  useEffect(() => {
    const again = () => void refresh();
    const timer = window.setInterval(again, 60_000);
    const today = async () => {
      if (board.period === "today") return again();
      // The week is on the board: "Your day" still follows today.
      try {
        const res = await fetch("/api/internal/calls/board?period=today", { cache: "no-store" });
        if (res.ok) setMine(((await res.json()) as Board).rows.find((r) => r.user_id === me) ?? null);
      } catch {}
      again();
    };
    const saved = () => {
      if (preview) return setMine((m) => (m ? { ...m, calls: m.calls + 1 } : m));
      void today();
    };
    window.addEventListener("calls:saved", saved);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("calls:saved", saved);
    };
  }, [refresh, board.period, me, preview]);

  return (
    <BoardContext.Provider value={{ board, me, mine, refresh: () => void refresh() }}>
      <div className="mx-auto grid w-full max-w-[84rem] lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-8 lg:px-6" data-internal-shell>
        <aside className="lg:sticky lg:top-6 lg:self-start lg:pt-6" aria-label={t.boardTitle.en}>
          <Leaderboard board={board} me={me} onPeriod={(p) => void refresh(p)} />
        </aside>
        <div className="min-w-0">
          <InternalNav role={role} current={current} />
          {children}
        </div>
      </div>
    </BoardContext.Provider>
  );
}

function Leaderboard({ board, me, onPeriod }: { board: Board; me: string; onPeriod: (p: BoardPeriod) => void }) {
  const { lang } = useLang();
  const rows = board.rows;
  const top = Math.max(1, ...rows.map((r) => r.calls));
  const mine = rows.findIndex((r) => r.user_id === me);
  const periods: [BoardPeriod, string][] = [
    ["today", t.boardToday[lang]],
    ["week", t.boardWeek[lang]],
  ];

  const list = (
    <div className="grid gap-4">
      <div className="flex gap-1.5" role="group" aria-label={t.boardTitle[lang]}>
        {periods.map(([p, label]) => (
          <button
            key={p}
            type="button"
            aria-pressed={board.period === p}
            onClick={() => onPeriod(p)}
            data-board-period={p}
            className={`min-h-9 rounded-full border px-3.5 text-[0.85rem] ${board.period === p ? "border-ink bg-ink text-cream" : "border-line hover:border-ink/40"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {rows.length ? (
        <ol className="grid gap-1" data-board>
          {rows.map((r, i) => (
            <BoardLine key={r.user_id} row={r} rank={i + 1} top={top} self={r.user_id === me} />
          ))}
        </ol>
      ) : (
        <p className="text-[0.9rem] text-stone">{t.boardEmpty[lang]}</p>
      )}
    </div>
  );

  return (
    <>
      {/* Phones and tablets: one line that opens the board. */}
      <details className="border-b border-line bg-cream/80 px-4 py-3 lg:hidden" data-board-strip>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[0.95rem]">
          <span className="font-medium">{t.boardTitle[lang]}</span>
          <span className="text-stone tabular-nums">
            {mine >= 0
              ? t.boardYou[lang].replace("{rank}", String(mine + 1)).replace("{n}", String(rows.length)).replace("{calls}", String(rows[mine]!.calls))
              : `${rows.length}`}
          </span>
        </summary>
        <div className="pt-4">{list}</div>
      </details>
      {/* Wide screens: the board stands on the left. */}
      <div className="hidden rounded-[1.5rem] border border-line bg-cream p-5 lg:block">
        <h2 className="mb-4 text-[1.15rem] font-medium">{t.boardTitle[lang]}</h2>
        {list}
      </div>
    </>
  );
}

function BoardLine({ row: r, rank, top, self }: { row: BoardRow; rank: number; top: number; self: boolean }) {
  const { lang } = useLang();
  const closer = r.role === "closer";
  const extra = [
    `${r.reached} ${t.boardReached[lang]}`,
    closer ? `${r.won} ${t.boardWon[lang]}` : `${r.interested} ${t.boardHanded[lang]}`,
    talkLabel(r.talk_seconds, lang),
  ].join(" · ");
  return (
    <li
      className={`grid grid-cols-[1.6rem_1fr_auto] items-center gap-x-2.5 rounded-xl px-2.5 py-2 ${self ? "bg-ink/[0.06]" : ""}`}
      data-board-row={r.display_name}
      aria-current={self || undefined}
    >
      <span className={`text-center text-[0.95rem] tabular-nums ${rank === 1 && r.calls > 0 ? "font-semibold text-[#8a5a12]" : "text-stone"}`}>{rank}</span>
      <span className="min-w-0">
        <span className="block truncate text-[0.98rem] font-medium">
          {r.display_name}
          {self ? <span className="ml-1.5 text-[0.78rem] font-normal text-stone">({t.you[lang]})</span> : null}
          {r.role !== "caller" ? <span className="ml-1.5 rounded-full border border-line px-1.5 py-px align-middle text-[0.68rem] font-normal text-stone">{roleLabels[r.role][lang]}</span> : null}
        </span>
        <span className="block text-[0.76rem] leading-snug text-stone">
          {extra}
        </span>
        <span className="mt-1 block h-1 rounded-full bg-line" aria-hidden>
          <span className={`block h-1 rounded-full ${rank === 1 && r.calls > 0 ? "bg-[#c08a2e]" : "bg-ink/55"}`} style={{ width: `${Math.round((r.calls / top) * 100)}%` }} />
        </span>
      </span>
      <span className="text-right">
        <span className="block text-[1.35rem] leading-none font-medium tabular-nums">{r.calls}</span>
        <span className="block text-[0.7rem] text-stone">{t.calls[lang].toLocaleLowerCase(lang === "tr" ? "tr-TR" : "en-GB")}</span>
      </span>
    </li>
  );
}

/**
 * "Your day" over the list: the member's own numbers today (from the board) and, on the
 * caller's list, what is left on it.
 */
export function MyDay({ left }: { left?: number }) {
  const { lang } = useLang();
  const ctx = useBoard();
  if (!ctx) return null;
  const m = ctx.mine;
  const closer = m?.role === "closer";
  const cells: [string, string, string][] = [
    ["calls", String(m?.calls ?? 0), t.calls[lang].toLocaleLowerCase(lang === "tr" ? "tr-TR" : "en-GB")],
    ["reached", String(m?.reached ?? 0), t.boardReached[lang]],
    closer ? ["won", String(m?.won ?? 0), t.boardWon[lang]] : ["handed", String(m?.interested ?? 0), t.boardHanded[lang]],
    ["talk", talkLabel(m?.talk_seconds ?? 0, lang), t.talk[lang].toLocaleLowerCase(lang === "tr" ? "tr-TR" : "en-GB")],
    ...(left !== undefined ? [["left", String(Math.max(0, left)), t.left[lang]] as [string, string, string]] : []),
  ];
  return (
    <section className="mt-5 rounded-2xl border border-line bg-cream p-4 sm:p-5" aria-label={t.myDay[lang]} data-my-day>
      <h2 className="text-[0.95rem] text-stone">{t.myDay[lang]}</h2>
      <dl className="mt-2 grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-5">
        {cells.map(([id, value, label]) => (
          <div key={id} className="flex flex-col" data-my-day-cell={id}>
            <dt className="order-2 text-[0.8rem] text-stone">{label}</dt>
            <dd className="text-[1.45rem] leading-tight font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
