"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { PenLine } from "lucide-react";
import { useEffect, useState } from "react";
import { OwnWords } from "@/components/site/OwnWords";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";
import { hookCopy, hooks, type HookAnswers, type HookId } from "@/lib/site/hooks";

const ease = [0.22, 1, 0.36, 1] as const;
/** The one warm colour of these pictures: late sun on the water. */
const sun = "#f2c18d";

/**
 * "What matters for your brand?" before the form (lib/site/hooks.ts), in the start screen's
 * glass box: three wish cards, each with its small moving picture, picked or left as they
 * like, then "Continue". The title stands large above the box (StartHero). Motion draws the
 * pictures, drawn again when the opening leaves and whenever the pointer comes over a card;
 * with reduced motion they stand finished.
 */
export function WishesScreen({ initial, onDone }: { initial: HookAnswers; onDone: (answers: HookAnswers) => void }) {
  const { lang } = useLang();
  const [picked, setPicked] = useState<HookAnswers>(initial);
  const toggle = (id: HookId) => setPicked((p) => ({ ...p, [id]: !p[id] }));
  /** Each picture's play count: a new count draws it again from the start. */
  const [plays, setPlays] = useState<Record<string, number>>({});
  const replay = (id?: HookId) => setPlays((p) => Object.fromEntries(hooks.map((h) => [h.id, (p[h.id] ?? 0) + (!id || id === h.id ? 1 : 0)])));

  // Behind the opening (#start is inert there) the pictures would play unseen: draw them
  // again the moment the start screen opens up.
  useEffect(() => {
    const start = document.getElementById("start");
    if (!start?.hasAttribute("inert")) return;
    const watch = new MutationObserver(() => {
      if (start.hasAttribute("inert")) return;
      watch.disconnect();
      replay();
    });
    watch.observe(start, { attributes: true, attributeFilter: ["inert"] });
    return () => watch.disconnect();
  }, []);

  return (
    <div data-wishes>
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{hookCopy.hint[lang]}</p>
      <div className="grid gap-2.5 md:grid-cols-3">
        {hooks.map((h) => {
          const on = !!picked[h.id];
          return (
            // A checkbox of its own (its picture holds blocks a <button> can't).
            <div
              key={h.id}
              role="checkbox"
              tabIndex={0}
              data-wish={h.id}
              aria-checked={on}
              aria-label={h.wish[lang]}
              onClick={() => toggle(h.id)}
              onMouseEnter={() => replay(h.id)}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  toggle(h.id);
                }
              }}
              className={`cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-snow select-dark relative flex items-center gap-3 rounded-[1.25rem] border p-2.5 text-left transition-colors md:flex-col md:items-stretch md:p-3 ${
                on ? "border-[#f2c18d] bg-[#f2c18d]/12" : "border-snow/18 bg-snow/[0.04] hover:border-snow/40"
              }`}
            >
              <span className="block h-[5.5rem] w-[8.5rem] shrink-0 md:h-[8.5rem] md:w-full">
                {/* Its own presence, so the picture plays on the screen's first view too; a new
                    key (the opening gone, the pointer over the card) draws it again. */}
                <AnimatePresence mode="wait">
                  {h.id === "costs" ? (
                    <CostsArt key={`costs-${plays.costs ?? 0}`} />
                  ) : h.id === "sales" ? (
                    <SalesArt key={`sales-${plays.sales ?? 0}`} />
                  ) : (
                    <NightArt key={`night-${plays.night ?? 0}`} compact />
                  )}
                </AnimatePresence>
              </span>
              <span className="flex flex-1 items-start gap-2.5 md:px-1 md:pb-1">
                <span className="text-[0.98rem] leading-snug text-snow md:text-[1rem]">{h.wish[lang]}</span>
                <span
                  aria-hidden
                  className={`mt-0.5 ml-auto grid size-5 shrink-0 place-items-center rounded-full border text-[0.7rem] transition-colors ${
                    on ? "border-[#f2c18d] bg-[#f2c18d] text-[#1a140c]" : "border-snow/40 text-transparent"
                  }`}
                >
                  ✓
                </span>
              </span>
            </div>
          );
        })}
      </div>
      {/* "Something else": a slim card across the row, and their own words under it. */}
      <button
        type="button"
        role="checkbox"
        aria-checked={!!picked.otherOn}
        data-wish="other"
        onClick={() => setPicked((p) => ({ ...p, otherOn: !p.otherOn }))}
        className={`pick-card select-dark mt-2.5 flex w-full items-center gap-3 rounded-[1.25rem] border px-3.5 py-3 text-left transition-[color,background-color,border-color,transform] active:scale-[0.99] ${
          picked.otherOn ? "border-[#f2c18d] bg-[#f2c18d]/12" : "border-snow/18 bg-snow/[0.04] hover:border-snow/40"
        }`}
      >
        <span className={`pick-dot grid size-8 shrink-0 place-items-center rounded-full transition-colors ${picked.otherOn ? "bg-[#f2c18d] text-[#1a140c]" : "bg-snow/10 text-snow/85"}`}>
          <PenLine aria-hidden data-ico="pen" className="pick-ico size-4" strokeWidth={1.8} />
        </span>
        <span className="leading-tight">
          <span className="block text-[0.98rem] text-snow">{hookCopy.other[lang]}</span>
          <span className="mt-0.5 block text-[0.8rem] text-snow/60">{hookCopy.otherNote[lang]}</span>
        </span>
        <span
          aria-hidden
          className={`ml-auto grid size-5 shrink-0 place-items-center rounded-full border text-[0.7rem] transition-colors ${
            picked.otherOn ? "border-[#f2c18d] bg-[#f2c18d] text-[#1a140c]" : "border-snow/40 text-transparent"
          }`}
        >
          ✓
        </span>
      </button>
      <OwnWords
        id="wish-other"
        open={!!picked.otherOn}
        value={picked.other ?? ""}
        setValue={(other) => setPicked((p) => ({ ...p, other }))}
        label={hookCopy.otherLabel}
        placeholder={hookCopy.otherPlaceholder}
        maxLength={80}
      />
      <button
        type="button"
        data-autofocus
        data-wishes-continue
        onClick={() => onDone({ costs: !!picked.costs, sales: !!picked.sales, night: !!picked.night, otherOn: !!picked.otherOn, other: picked.other ?? "" })}
        className="mt-4 w-full rounded-full bg-snow py-3.5 text-[1.02rem] font-medium text-ink transition-colors hover:bg-white"
      >
        {hookCopy.goOn[lang]}
      </button>
    </div>
  );
}

const label: Record<string, Localized> = {
  cost: { en: "Cost", tr: "Maliyet" },
  seen: { en: "Visibility", tr: "Görünürlük" },
  months: { en: "Every month", tr: "Her ay" },
  ask: { en: "Is there a slot tomorrow morning?", tr: "Yarın sabah için yeriniz var mı?" },
  reply: { en: "Yes, 11:00 is free. Shall I book it for you?", tr: "Var, 11:00 boş. Sizin için ayırayım mı?" },
};

/** Spend going down, being seen going up: two bars passing each other. */
function CostsArt() {
  const { lang } = useLang();
  const still = useReducedMotion();
  // First the way it is now: cost high, visibility low (rising from nothing, then a short hold);
  // then they swap: visibility climbs while the cost comes down.
  const bar = (now: number, to: number) =>
    still
      ? { initial: false as const, animate: { scaleY: to } }
      : {
          initial: { scaleY: 0 },
          animate: { scaleY: [0, now, now, to] },
          transition: { duration: 3.4, times: [0, 0.26, 0.5, 1], ease: "easeInOut" as const, delay: 0.6 },
        };
  return (
    <svg viewBox="0 0 320 170" className="size-full" role="img" aria-label={`${label.cost[lang]} ↓ · ${label.seen[lang]} ↑`}>
      <line x1="40" y1="140" x2="280" y2="140" stroke="currentColor" strokeOpacity="0.3" />
      {/* Cost: tall, then low. */}
      <m.rect x="85" y="40" width="52" height="100" rx="10" fill={sun} fillOpacity="0.85" style={{ originY: 1, transformBox: "fill-box" }} {...bar(1, 0.32)} />
      {/* Visibility: low, then tall. */}
      <m.rect x="183" y="40" width="52" height="100" rx="10" fill="currentColor" fillOpacity="0.92" style={{ originY: 1, transformBox: "fill-box" }} {...bar(0.22, 1)} />
      <m.g initial={still ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.6, duration: 0.5 }}>
        <path d="M111 66 l0 26 m-8 -8 l8 8 8 -8" stroke={sun} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {/* A small crowd over the tall bar: more people seeing the brand. Kept inside the picture (y 8 to 32). */}
        <g fill="currentColor">
          <circle cx="193" cy="17" r="3.8" fillOpacity="0.7" />
          <path d="M186 31 a7 6 0 0 1 14 0 Z" fillOpacity="0.7" />
          <circle cx="225" cy="17" r="3.8" fillOpacity="0.7" />
          <path d="M218 31 a7 6 0 0 1 14 0 Z" fillOpacity="0.7" />
          <circle cx="209" cy="13" r="4.6" />
          <path d="M200.5 31 a8.5 7.5 0 0 1 17 0 Z" />
        </g>
      </m.g>
      <text x="111" y="160" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="12">
        {label.cost[lang]}
      </text>
      <text x="209" y="160" textAnchor="middle" fill="currentColor" fillOpacity="0.75" fontSize="12">
        {label.seen[lang]}
      </text>
    </svg>
  );
}

/** A line climbing month by month, drawing itself, the last point glowing. */
function SalesArt() {
  const { lang } = useLang();
  const still = useReducedMotion();
  const line = "M20 140 C60 132 70 118 100 116 S140 98 165 92 S205 70 230 58 S275 30 300 18";
  return (
    <svg viewBox="0 0 320 170" className="size-full" role="img" aria-label={`${label.months[lang]} ↑`}>
      <defs>
        <linearGradient id="hook-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sun} stopOpacity="0.45" />
          <stop offset="1" stopColor={sun} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[40, 80, 120].map((y) => (
        <line key={y} x1="20" y1={y} x2="300" y2={y} stroke="currentColor" strokeOpacity="0.12" strokeDasharray="3 6" />
      ))}
      <line x1="20" y1="150" x2="300" y2="150" stroke="currentColor" strokeOpacity="0.3" />
      {/* Bars under the line, rising one after another. */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const h = 22 + i * 18;
        return (
          <m.rect
            key={i}
            x={34 + i * 46}
            y={150 - h}
            width="18"
            height={h}
            rx="4"
            fill="currentColor"
            fillOpacity="0.16"
            style={{ originY: 1, transformBox: "fill-box" }}
            initial={still ? false : { scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.6, ease, delay: 0.15 + i * 0.12 }}
          />
        );
      })}
      <m.path d={`${line} L300 150 L20 150 Z`} fill="url(#hook-area)" initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 0.8 }} />
      <m.path
        d={line}
        fill="none"
        stroke={sun}
        strokeWidth="3.5"
        strokeLinecap="round"
        initial={still ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.6, ease: "easeInOut", delay: 0.3 }}
      />
      <m.g initial={still ? false : { opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.8, duration: 0.4 }} style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}>
        <circle cx="300" cy="18" r="11" fill={sun} fillOpacity="0.3" className={still ? "" : "hook-ping"} />
        <circle cx="300" cy="18" r="5.5" fill={sun} />
      </m.g>
      <text x="20" y="166" fill="currentColor" fillOpacity="0.7" fontSize="12">
        {label.months[lang]} ↑
      </text>
    </svg>
  );
}

/** Night, a question from a customer, and the answer typed back at once. */
function NightArt({ compact = false }: { compact?: boolean }) {
  const { lang } = useLang();
  const still = useReducedMotion();
  const appear = (delay: number) => (still ? { initial: false as const } : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, ease, delay } });
  return (
    <div className={`relative flex size-full flex-col justify-end px-1 pb-1 ${compact ? "gap-1 text-[0.62rem] leading-tight md:text-[0.7rem]" : "gap-2 text-[0.9rem]"}`}>
      {/* The moon and a few stars; the hour. */}
      <div aria-hidden className="absolute top-0 left-1 flex items-center gap-2 text-snow/75">
        <svg viewBox="0 0 24 24" className="size-6">
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill={sun} />
        </svg>
        <span className="tabular-nums">02:14</span>
      </div>
      <span aria-hidden className={`absolute top-2 right-8 size-1 rounded-full bg-snow ${still ? "" : "hook-twinkle"}`} />
      <span aria-hidden className={`absolute top-8 right-20 size-0.5 rounded-full bg-snow ${still ? "" : "hook-twinkle [animation-delay:0.8s]"}`} />
      <m.p {...appear(0.2)} className={`max-w-[85%] self-start rounded-2xl rounded-bl-md bg-snow/15 text-snow ${compact ? "px-2 py-1" : "px-3.5 py-2"}`}>
        {label.ask[lang]}
      </m.p>
      {/* "Typing…", then the answer, in the same place. */}
      <div className="grid justify-items-end">
        {still ? null : (
          <m.span
            aria-hidden
            className="col-start-1 row-start-1 flex gap-1 self-end rounded-2xl bg-snow/80 px-3 py-2.5"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.2, times: [0, 0.15, 0.85, 1], delay: 0.9 }}
          >
            {[0, 1, 2].map((i) => (
              <span key={i} className="hook-dot size-1.5 rounded-full bg-ink/60" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </m.span>
        )}
        <m.p {...appear(2.1)} className={`col-start-1 row-start-1 max-w-[85%] rounded-2xl rounded-br-md bg-snow text-ink ${compact ? "px-2 py-1" : "px-3.5 py-2"}`}>
          {label.reply[lang]}
        </m.p>
      </div>
    </div>
  );
}
