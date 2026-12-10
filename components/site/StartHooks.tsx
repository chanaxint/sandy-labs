"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";
import { type HookId, hooks } from "@/lib/site/hooks";

const ease = [0.22, 1, 0.36, 1] as const;
/** The one warm colour of these pictures: late sun on the water. */
const sun = "#f2c18d";

/**
 * One question before the form (lib/site/hooks.ts), in the start screen's glass box: a
 * small moving picture of what it asks about, then two answers that are both a yes, in different directions ("Yes, both" or "Being seen comes first"). The question itself
 * stands large above the box (StartHero). Motion draws the pictures; with reduced motion
 * they stand finished.
 */
export function HookScreen({ id, onAnswer }: { id: HookId; onAnswer: (yes: boolean) => void }) {
  const { lang } = useLang();
  const hook = hooks.find((h) => h.id === id)!;
  const [picked, setPicked] = useState<boolean | null>(null);
  const answer = (yes: boolean) => {
    if (picked !== null) return;
    setPicked(yes);
    // Let the choice show for a moment, then on.
    window.setTimeout(() => onAnswer(yes), 420);
  };

  return (
    <div data-hook={id}>
      <div className="mx-auto h-[clamp(9rem,22svh,11.5rem)] w-full max-w-[26rem]">
        {/* Its own presence, so the picture plays even on the screen's first question. */}
        <AnimatePresence>{id === "costs" ? <CostsArt key="costs" /> : id === "sales" ? <SalesArt key="sales" /> : <NightArt key="night" />}</AnimatePresence>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-[1.4fr_1fr]">
        <m.button
          type="button"
          data-autofocus
          onClick={() => answer(true)}
          className="select-dark relative flex items-center justify-center overflow-hidden rounded-full bg-snow py-3.5 text-[1.02rem] font-medium text-ink"
          animate={picked === true ? { scale: [1, 1.04, 1] } : {}}
          transition={{ duration: 0.4, ease }}
        >
          {/* A soft light runs across it once, when chosen. */}
          {picked === true ? (
            <m.span
              aria-hidden
              className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent"
              initial={{ x: "-120%" }}
              animate={{ x: "320%" }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          ) : null}
          <span className="relative">{hook.yes[lang]}</span>
        </m.button>
        <button
          type="button"
          onClick={() => answer(false)}
          className="create-back rounded-full border border-snow/30 py-3.5 text-snow/85 transition-colors hover:border-snow/70 hover:text-snow"
        >
          {hook.other[lang]}
        </button>
      </div>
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
function NightArt() {
  const { lang } = useLang();
  const still = useReducedMotion();
  const appear = (delay: number) => (still ? { initial: false as const } : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, ease, delay } });
  return (
    <div className="relative flex size-full flex-col justify-end gap-2 px-1 pb-1 text-[0.9rem]">
      {/* The moon and a few stars; the hour. */}
      <div aria-hidden className="absolute top-0 left-1 flex items-center gap-2 text-snow/75">
        <svg viewBox="0 0 24 24" className="size-6">
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill={sun} />
        </svg>
        <span className="tabular-nums">02:14</span>
      </div>
      <span aria-hidden className={`absolute top-2 right-8 size-1 rounded-full bg-snow ${still ? "" : "hook-twinkle"}`} />
      <span aria-hidden className={`absolute top-8 right-20 size-0.5 rounded-full bg-snow ${still ? "" : "hook-twinkle [animation-delay:0.8s]"}`} />
      <m.p {...appear(0.2)} className="max-w-[80%] self-start rounded-2xl rounded-bl-md bg-snow/15 px-3.5 py-2 text-snow">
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
        <m.p {...appear(2.1)} className="col-start-1 row-start-1 max-w-[80%] rounded-2xl rounded-br-md bg-snow px-3.5 py-2 text-ink">
          {label.reply[lang]}
        </m.p>
      </div>
    </div>
  );
}
