"use client";

import { useGSAP } from "@gsap/react";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BotPackages } from "@/components/bots-page/BotPackages";
import { ScrollScene } from "@/components/scroll/ScrollScene";
import { SmartLink } from "@/components/ui/SmartLink";
import { businessBots, type BusinessBot } from "@/lib/ecosystem/bots";
import { useLang } from "@/lib/i18n/lang";
import { prefersReducedMotion, ScrollTrigger } from "@/lib/scroll/engine";
import { createScene } from "@/lib/scroll/scene";
import { botStories, sceneWords as w, storyCopy as c } from "@/lib/site/botStories";
import { identityCopy } from "@/lib/site/identity";
import { homeHref } from "@/lib/site/nav";
import { loadDraft } from "@/lib/site/start";

type Lang = "en" | "tr";

/**
 * The bots page below the painting (owner's brief, December 2026: scroll-led, pictured,
 * words that speak to the owner): an opening sentence lit word by word while its stage is
 * pinned, then one scene per bot, a small moving picture of what it does (its input turning
 * into its output) beside an emotional headline and the plain facts, and a closing line over the packages.
 *
 * Every scene is driven by one number, `--p` (0 → 1), written on its element by a scrubbed
 * ScrollTrigger scene as it passes (the DOM, never React state); the pictures read it in CSS
 * (`ramp`), so they move forward and back with the scroll. Reduced motion: `--p` is 1, the
 * pictures stand finished.
 */
export function BotStory() {
  const { lang } = useLang();
  // The work they said eats their time ("Lower my costs", on this device): those bots come first.
  const [picked, setPicked] = useState<string[]>([]);
  const [ownWork, setOwnWork] = useState("");
  useEffect(() => {
    const d = loadDraft();
    const t = d.tasks ?? [];
    /* eslint-disable react-hooks/set-state-in-effect */
    if (t.length) setPicked(t);
    if (t.includes("other")) setOwnWork(d.tasksOther ?? "");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (picked.length) ScrollTrigger.refresh();
  }, [picked]);
  const ordered = [...businessBots.filter((b) => picked.includes(b.id)), ...businessBots.filter((b) => !picked.includes(b.id))];
  return (
    <div className="on-ground bg-[#070707]">
      <Opening lang={lang} />
      <div className="mx-auto w-full max-w-[80rem] px-6 md:px-10">
        {ordered.map((bot, i) => (
          <BotScene key={bot.id} bot={bot} lang={lang} flip={i % 2 === 1} mine={picked.includes(bot.id)} />
        ))}
      </div>
      <Closing lang={lang} picked={picked} ownWork={ownWork} />
    </div>
  );
}

/** A share of the scene's progress between a and b, 0 → 1, as a CSS expression. */
const ramp = (a: number, b: number) => `clamp(0, calc((var(--p) - ${a}) / ${b - a}), 1)`;
const fadeUp = (a: number, b: number, dist = 18): CSSProperties => ({
  opacity: ramp(a, b),
  transform: `translateY(calc((1 - ${ramp(a, b)}) * ${dist}px))`,
});

/** Writes the scrubbed progress of `ref`'s element to its `--p` while it crosses the screen. */
function useProgress(
  ref: React.RefObject<HTMLElement | null>,
  start = "top 85%",
  length = 0.9,
  watch?: { trigger: React.RefObject<HTMLElement | null>; end: string },
) {
  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      if (prefersReducedMotion()) {
        el.style.setProperty("--p", "1");
        return;
      }
      el.style.setProperty("--p", "0");
      const trigger = watch?.trigger.current ?? el;
      const scene = createScene({ trigger, length, start, end: watch?.end, onUpdate: (u) => el.style.setProperty("--p", u.progress.toFixed(4)) });
      return () => scene.kill();
    },
    { dependencies: [] },
  );
}

function Opening({ lang }: { lang: Lang }) {
  const words = c.opening[lang].split(" ");
  const n = words.length;
  return (
    <ScrollScene
      id="bots-night"
      length={1.3}
      className="grid place-items-center"
      onUpdate={(u) => {
        const el = document.querySelector<HTMLElement>("[data-scene='bots-night']");
        el?.style.setProperty("--p", prefersReducedMotion() ? "1" : u.progress.toFixed(4));
      }}
    >
      <div className="w-[min(60rem,calc(100%-3rem))] text-center">
        <p className="font-serif text-[clamp(2.4rem,1.4rem+4.2vw,5.6rem)] leading-[1.04] text-balance">
          {words.map((word, i) => {
            const a = (i / n) * 0.7;
            return (
              <span key={i} style={{ opacity: `calc(0.14 + 0.86 * ${ramp(a, a + 0.18)})` }}>
                {word}
                {i < n - 1 ? " " : ""}
              </span>
            );
          })}
        </p>
        <p className="lede mx-auto mt-8 max-w-[38rem]" style={fadeUp(0.72, 0.92)}>
          {c.openingNote[lang]}
        </p>
      </div>
    </ScrollScene>
  );
}

function BotScene({ bot, lang, flip, mine }: { bot: BusinessBot; lang: Lang; flip: boolean; mine: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  // Follows the picture (owner's brief): it starts as the picture comes up from the bottom and
  // plays on while it stands in full view, ending once its middle passes 30% of the screen.
  useProgress(ref, "top 95%", 1, { trigger: picture, end: "center 30%" });
  const story = botStories[bot.id];
  return (
    <article
      ref={ref}
      data-bot-scene={bot.id}
      className="grid items-center gap-10 border-t border-snow/10 py-[clamp(4rem,9vw,8rem)] md:grid-cols-2 md:gap-16"
      style={{ "--p": 1 } as CSSProperties}
    >
      <div className={`order-2 ${flip ? "md:order-2" : "md:order-1"}`} style={fadeUp(0, 0.35, 26)}>
        <p className="flex flex-wrap items-center gap-2.5 text-[0.85rem] text-[#f2c18d]">
          {bot.name[lang]}
          {mine ? (
            <span data-my-pick className="rounded-full bg-[#f2c18d] px-2.5 py-0.5 text-[0.75rem] text-[#1a140c]">
              {identityCopy.yourPick[lang]}
            </span>
          ) : null}
        </p>
        <h3 className="mt-4 font-serif text-[clamp(2rem,1.3rem+2.4vw,3.6rem)] leading-[1.05] text-balance">{story?.headline[lang]}</h3>
        <p className="lede mt-5 max-w-[34rem]">{story?.body[lang]}</p>
        <dl className="mt-7 grid gap-2 text-[0.95rem] sm:grid-cols-2 sm:gap-4">
          <div className="rounded-2xl border border-snow/12 px-4 py-3">
            <dt className="text-[0.78rem] text-snow/55">{c.give[lang]}</dt>
            <dd className="mt-1 text-snow/85">{bot.input[lang]}</dd>
          </div>
          <div className="rounded-2xl border border-[#f2c18d]/35 bg-[#f2c18d]/[0.06] px-4 py-3">
            <dt className="text-[0.78rem] text-[#f2c18d]">{c.get[lang]}</dt>
            <dd className="mt-1 text-snow">{bot.output[lang]}</dd>
          </div>
        </dl>
      </div>
      {/* The picture first on phones, beside the words on wider screens. */}
      <div ref={picture} className={`order-1 ${flip ? "md:order-1" : "md:order-2"}`} aria-hidden>
        <Stage>{scenes[bot.id]?.(lang) ?? null}</Stage>
      </div>
    </article>
  );
}

/** The closing line, over the packages (BotPackages). */
function Closing({ lang, picked, ownWork }: { lang: Lang; picked: string[]; ownWork: string }) {
  const ref = useRef<HTMLElement>(null);
  useProgress(ref, "top 90%", 0.7);
  return (
    <section ref={ref} className="mx-auto w-full max-w-[80rem] px-6 pt-[clamp(4rem,9vw,8rem)] pb-[clamp(5rem,11vw,9rem)] text-center md:px-10">
      <h2 className="mx-auto max-w-[46rem] font-serif text-[clamp(2.3rem,1.4rem+3.4vw,4.8rem)] leading-[1.04] text-balance" style={fadeUp(0, 0.5, 30)}>
        {c.closing[lang]}
      </h2>
      <BotPackages picked={picked} ownWork={ownWork} lang={lang} />
      <div className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[0.95rem]">
        <SmartLink href={homeHref("contact")} className="text-snow/75 underline-offset-4 transition-colors hover:text-snow hover:underline">
          {lang === "tr" ? "Sorunuz mu var? Bize ulaşın" : "A question? Talk to us"}
        </SmartLink>
        <SmartLink href="/" className="text-snow/75 underline-offset-4 transition-colors hover:text-snow hover:underline">
          {lang === "tr" ? "Cevapları düzenle" : "Edit answers"}
        </SmartLink>
      </div>
    </section>
  );
}

/* ---------- The pictures: each bot's input becoming its output, all read from --p. ---------- */

function Stage({ children }: { children: ReactNode }) {
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.75rem] border border-snow/10 bg-[radial-gradient(120%_90%_at_30%_10%,#1d1a16_0%,#0f0f0f_60%,#0b0b0b_100%)]">
      {children}
    </div>
  );
}

const paper = "rounded-[6px] bg-[#efe9df] shadow-[0_12px_30px_-12px_rgba(0,0,0,0.7)]";
const ink = "bg-[#2b2620]/25";
const line = (wPct: number, extra = "") => <i className={`block h-[5px] rounded-full ${ink} ${extra}`} style={{ width: `${wPct}%` }} />;
/** A soft arrow in the middle: the work passing through. */
const Flow = ({ at = 0.35 }: { at?: number }) => (
  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ opacity: ramp(at - 0.1, at + 0.1) }}>
    <div className="grid size-12 place-items-center rounded-full border border-[#f2c18d]/40 bg-[#f2c18d]/10 text-[#f2c18d]">→</div>
  </div>
);

const scenes: Record<string, (lang: Lang) => ReactNode> = {
  invoices: (lang) => (
    <>
      {/* Three receipts, slipping in from the left and fading as they pass… */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={`absolute top-[18%] left-[7%] w-[28%] p-3 ${paper}`}
          style={{
            rotate: `${(i - 1) * 7}deg`,
            transform: `translate(calc(${ramp(0.1 + i * 0.08, 0.45 + i * 0.08)} * 60%), ${i * 14}px)`,
            opacity: `calc(1 - ${ramp(0.45 + i * 0.08, 0.6 + i * 0.08)} * 0.85)`,
          }}
        >
          <div className="space-y-2">
            {line(60)}
            {line(85)}
            {line(40)}
            <i className="mt-3 block h-[5px] w-[30%] rounded-full bg-[#2b2620]/50" />
          </div>
        </div>
      ))}
      <Flow at={0.4} />
      {/* …into a clean sheet, its rows filling one by one, one flagged. */}
      <div className="absolute top-[14%] right-[6%] w-[42%] overflow-hidden rounded-[10px] border border-snow/15 bg-[#151515]">
        <div className="h-6 border-b border-snow/10 bg-[#1f3b2d]/60" />
        {[0, 1, 2, 3, 4, 5].map((r) => (
          <div key={r} className={`flex items-center gap-2 border-b border-snow/5 px-2.5 py-2 ${r === 3 ? "bg-[#f2c18d]/10" : ""}`} style={{ opacity: ramp(0.45 + r * 0.06, 0.55 + r * 0.06) }}>
            <i className="block h-[5px] w-[30%] rounded-full bg-snow/30" />
            <i className="block h-[5px] w-[22%] rounded-full bg-snow/20" />
            <i className="ml-auto block h-[5px] w-[18%] rounded-full bg-snow/35" />
            {r === 3 ? <span className="rounded-full bg-[#f2c18d] px-1.5 text-[9px] leading-4 text-[#1a140c]">{w.flagged[lang]}</span> : null}
          </div>
        ))}
      </div>
    </>
  ),

  collections: (lang) => (
    <>
      <div className="absolute top-[14%] left-[7%] w-[38%] space-y-2.5">
        {[78, 52, 90, 38].map((wd, i) => (
          <div key={i} className="flex items-center gap-2 rounded-[10px] border border-snow/10 bg-[#141414] px-3 py-2.5" style={{ opacity: `calc(1 - ${ramp(0.55, 0.9)} * 0.5)` }}>
            <i className="block size-5 rounded-full bg-snow/15" />
            <i className="block h-[5px] rounded-full bg-snow/30" style={{ width: `${wd * 0.45}%` }} />
            <i className="ml-auto block h-[5px] w-[22%] rounded-full bg-[#f2c18d]/60" />
          </div>
        ))}
      </div>
      <Flow at={0.35} />
      <div className="absolute top-[10%] right-[6%] w-[42%] space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-[14px] rounded-br-[4px] bg-[#1f2a22] px-3.5 py-3 text-[11px] leading-snug text-snow/90 md:text-[12px]" style={fadeUp(0.4 + i * 0.14, 0.55 + i * 0.14, 14)}>
            {w.reminder[lang]}
            <span className="mt-2 block h-[4px] w-[60%] rounded-full bg-snow/15" />
          </div>
        ))}
      </div>
    </>
  ),

  quotes: (lang) => (
    <>
      <div className="absolute top-[22%] left-[7%] w-[36%] rounded-[16px] rounded-bl-[4px] bg-[#1b1b1b] px-4 py-3 text-[12px] leading-snug text-snow/85 md:text-[13px]" style={{ opacity: `calc(1 - ${ramp(0.5, 0.8)} * 0.6)` }}>
        “{w.request[lang]}”
      </div>
      <Flow at={0.38} />
      <div className={`absolute top-[8%] right-[8%] w-[38%] p-4 ${paper}`} style={{ ...fadeUp(0.35, 0.6, 30), rotate: "2deg" }}>
        <div className="flex items-center justify-between">
          <i className="block size-5 rounded-full bg-[#b07a3c]/70" />
          <span className="text-[9px] font-semibold tracking-[0.18em] text-[#2b2620]/70">{w.quote[lang]} #0142</span>
        </div>
        <div className="mt-4 space-y-2.5">
          {[0, 1, 2].map((r) => (
            <div key={r} className="flex items-center gap-2" style={{ opacity: ramp(0.55 + r * 0.08, 0.65 + r * 0.08) }}>
              {line(50)}
              <i className="ml-auto block h-[5px] w-[18%] rounded-full bg-[#2b2620]/45" />
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end border-t border-[#2b2620]/15 pt-3" style={{ opacity: ramp(0.85, 0.95) }}>
          <i className="block h-[7px] w-[34%] rounded-full bg-[#2b2620]/60" />
        </div>
      </div>
    </>
  ),

  reports: (lang) => (
    <>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute h-[22%] w-[16%] rounded-[8px] border border-snow/12 bg-[#151515]"
          style={{ left: `${8 + i * 4}%`, top: `${20 + i * 18}%`, opacity: `calc(1 - ${ramp(0.35, 0.6)})`, transform: `translateX(calc(${ramp(0.1, 0.5)} * 80%))` }}
        >
          <i className="m-2 block h-[4px] w-[50%] rounded-full bg-[#5aa37a]/60" />
          <i className="mx-2 block h-[4px] w-[70%] rounded-full bg-snow/15" />
        </div>
      ))}
      <div className="absolute inset-y-[10%] right-[6%] w-[60%] rounded-[14px] border border-snow/12 bg-[#121212] p-4" style={fadeUp(0.3, 0.55, 24)}>
        <div className="flex items-center justify-between text-[10px] text-snow/60 md:text-[11px]">
          <span>✉ {w.monday[lang]}</span>
          <i className="block h-[4px] w-[30%] rounded-full bg-snow/15" />
        </div>
        <svg viewBox="0 0 200 100" className="mt-4 h-[62%] w-full overflow-visible">
          {[0, 1, 2, 3, 4, 5].map((b) => (
            <rect key={b} x={10 + b * 31} y={100 - (20 + b * 11)} width="16" height={20 + b * 11} rx="3" fill="#f6f7f4" fillOpacity="0.08" />
          ))}
          <path
            d="M10 82 C 40 76, 55 70, 75 64 S 120 44, 140 40 S 175 22, 192 14"
            fill="none"
            stroke="#f2c18d"
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={1}
            style={{ strokeDasharray: 1, strokeDashoffset: `calc(1 - ${ramp(0.45, 0.9)})` }}
          />
        </svg>
        <div className="mt-2 space-y-1.5" style={{ opacity: ramp(0.8, 0.95) }}>
          <i className="block h-[4px] w-[80%] rounded-full bg-snow/20" />
          <i className="block h-[4px] w-[55%] rounded-full bg-snow/15" />
        </div>
      </div>
    </>
  ),

  assistant: (lang) => (
    <>
      {/* The night outside, a phone glowing with the conversation. */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(60% 50% at 80% 10%, rgba(242,193,141,0.12), transparent 70%)" }} />
      {[12, 30, 64, 82, 22, 70].map((x, i) => (
        <i key={i} className="absolute size-[2px] rounded-full bg-snow/60" style={{ left: `${x}%`, top: `${8 + ((i * 13) % 30)}%`, opacity: `calc(0.3 + ${ramp(0, 0.4)} * 0.5)` }} />
      ))}
      <div className="absolute top-[8%] left-1/2 h-[92%] w-[44%] -translate-x-1/2 rounded-t-[26px] border border-snow/15 bg-[#101312] px-3 pt-3">
        <div className="text-center text-[10px] text-snow/55">02:14</div>
        <div className="mt-3 space-y-2.5">
          <div className="ml-auto w-[78%] rounded-[14px] rounded-br-[4px] bg-[#1f2a22] px-3 py-2 text-[11px] leading-snug text-snow md:text-[12px]" style={fadeUp(0.15, 0.35, 12)}>
            {w.askHours[lang]}
          </div>
          <div className="flex w-[84%] items-center gap-1 rounded-[14px] rounded-bl-[4px] bg-snow/10 px-3 py-2" style={{ opacity: `calc(${ramp(0.35, 0.45)} * (1 - ${ramp(0.55, 0.6)}))` }}>
            {[0, 1, 2].map((d) => (
              <i key={d} className="block size-1.5 rounded-full bg-snow/60" />
            ))}
          </div>
          <div className="-mt-9 w-[84%] rounded-[14px] rounded-bl-[4px] bg-snow/12 px-3 py-2 text-[11px] leading-snug text-snow md:text-[12px]" style={fadeUp(0.55, 0.72, 12)}>
            {w.answerHours[lang]}
          </div>
        </div>
      </div>
    </>
  ),

  knowledge: (lang) => (
    <>
      <div className="absolute top-[16%] left-[7%] w-[40%] rounded-[16px] rounded-bl-[4px] bg-[#1b1b1b] px-4 py-3 text-[12px] text-snow/85 md:text-[13px]" style={fadeUp(0.05, 0.25, 14)}>
        {w.teamAsk[lang]}
      </div>
      {/* The shelf of documents it reads from. */}
      <div className="absolute bottom-[12%] left-[8%] flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-[70px] w-[46px] md:h-[84px] md:w-[56px] ${paper} ${i === 2 ? "ring-2 ring-[#f2c18d]" : ""}`} style={{ opacity: i === 2 ? 1 : `calc(1 - ${ramp(0.4, 0.6)} * 0.5)`, transform: i === 2 ? `translateY(calc(${ramp(0.3, 0.5)} * -10px))` : undefined }}>
            <div className="space-y-1.5 p-2">
              {line(80)}
              {line(55)}
              {line(70)}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute top-[34%] right-[6%] w-[46%] rounded-[16px] rounded-br-[4px] bg-snow/12 p-4 text-[12px] leading-snug text-snow md:text-[13px]" style={fadeUp(0.5, 0.72, 16)}>
        {w.teamAnswer[lang]}
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#f2c18d]/40 px-2.5 py-1 text-[10px] text-[#f2c18d] md:text-[11px]">📄 {w.source[lang]}</span>
      </div>
    </>
  ),

  products: (lang) => (
    <>
      {/* A plain box and a note… */}
      <div className="absolute top-[30%] left-[9%] size-[24%] rounded-[10px] bg-[linear-gradient(145deg,#c9a77a,#8b6a43)] shadow-[0_18px_30px_-14px_rgba(0,0,0,0.8)]" style={{ transform: `scale(calc(1 - ${ramp(0.4, 0.7)} * 0.15))` }}>
        <i className="absolute inset-x-0 top-1/2 h-[3px] bg-[#6b4f2f]/50" />
      </div>
      <Flow at={0.38} />
      {/* …told three ways: the store, and each marketplace. */}
      <div className="absolute top-[10%] right-[6%] w-[44%] space-y-2.5">
        {[w.store, w.market, w.market].map((label, i) => (
          <div key={i} className="rounded-[12px] border border-snow/12 bg-[#141414] px-3 py-2.5" style={fadeUp(0.42 + i * 0.13, 0.58 + i * 0.13, 16)}>
            <span className="text-[10px] text-[#f2c18d] md:text-[11px]">
              {label[lang]}
              {i > 0 ? ` ${i}` : ""}
            </span>
            <i className="mt-2 block h-[5px] w-[75%] rounded-full bg-snow/35" />
            <i className="mt-1.5 block h-[4px] w-[90%] rounded-full bg-snow/15" />
            <i className="mt-1.5 block h-[4px] w-[60%] rounded-full bg-snow/15" />
          </div>
        ))}
      </div>
    </>
  ),

  grants: (lang) => (
    <>
      {/* A thick guide… */}
      <div className="absolute top-[18%] left-[8%] w-[30%]">
        {[3, 2, 1, 0].map((i) => (
          <div key={i} className={`absolute inset-x-0 h-[150px] md:h-[180px] ${paper}`} style={{ top: i * 5, left: i * 4 }} />
        ))}
        <div className={`relative h-[150px] p-3 md:h-[180px] ${paper}`}>
          <span className="text-[9px] font-semibold tracking-[0.12em] text-[#2b2620]/70 md:text-[10px]">{w.guide[lang]}</span>
          <div className="mt-3 space-y-2">
            {[90, 70, 85, 60, 80].map((x, i) => (
              <i key={i} className={`block h-[5px] rounded-full ${i === 1 || i === 3 ? "bg-[#f2c18d]" : ink}`} style={{ width: `${x}%`, opacity: i === 1 || i === 3 ? ramp(0.2 + i * 0.05, 0.35 + i * 0.05) : 1 }} />
            ))}
          </div>
        </div>
      </div>
      <Flow at={0.4} />
      {/* …becoming the conditions, ticked off with their pages. */}
      <div className="absolute top-[14%] right-[6%] w-[44%] space-y-2.5">
        {[12, 18, 27, 31].map((pg, i) => (
          <div key={i} className="flex items-center gap-2.5 rounded-[10px] border border-snow/10 bg-[#141414] px-3 py-2.5" style={fadeUp(0.45 + i * 0.1, 0.58 + i * 0.1, 12)}>
            <span className="grid size-4 place-items-center rounded-full bg-[#f2c18d] text-[9px] text-[#1a140c]">✓</span>
            <i className="block h-[5px] w-[50%] rounded-full bg-snow/30" />
            <span className="ml-auto text-[10px] text-snow/50 md:text-[11px]">
              {w.page[lang]} {pg}
            </span>
          </div>
        ))}
      </div>
    </>
  ),

  website: (lang) => (
    <>
      {/* A few notes… */}
      <div className={`absolute top-[26%] left-[8%] w-[26%] p-3 ${paper}`} style={{ opacity: `calc(1 - ${ramp(0.45, 0.7)} * 0.6)` }}>
        <div className="space-y-2">
          {line(85)}
          {line(60)}
          {line(75)}
          {line(50)}
        </div>
      </div>
      <Flow at={0.38} />
      {/* …becoming a page in a browser, built from the top. */}
      <div className="absolute top-[12%] right-[6%] w-[50%] overflow-hidden rounded-[12px] border border-snow/12 bg-[#141414]" style={fadeUp(0.4, 0.55, 16)}>
        <div className="flex items-center gap-1.5 border-b border-snow/10 px-3 py-2">
          {[0, 1, 2].map((i) => (
            <i key={i} className="block size-1.5 rounded-full bg-snow/25" />
          ))}
          <span className="ml-2 text-[9px] text-snow/45 md:text-[10px]">{w.yourSite[lang]}</span>
        </div>
        <div className="space-y-2.5 p-3">
          <div className="rounded-[8px] bg-[#f2c18d]/15 p-3" style={{ opacity: ramp(0.5, 0.62) }}>
            <i className="block h-[7px] w-[70%] rounded-full bg-snow/60" />
            <i className="mt-2 block h-[4px] w-[50%] rounded-full bg-snow/25" />
            <i className="mt-3 block h-[14px] w-[34%] rounded-full bg-[#f2c18d]" />
          </div>
          <div className="grid grid-cols-3 gap-2" style={{ opacity: ramp(0.62, 0.74) }}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[34px] rounded-[6px] border border-snow/10 md:h-[42px]" />
            ))}
          </div>
          <div className="space-y-1.5" style={{ opacity: ramp(0.74, 0.86) }}>
            <i className="block h-[4px] w-[90%] rounded-full bg-snow/15" />
            <i className="block h-[4px] w-[65%] rounded-full bg-snow/15" />
          </div>
        </div>
      </div>
    </>
  ),

  emails: (lang) => (
    <>
      {/* Envelopes, one for each moment… */}
      <div className="absolute top-[30%] left-[8%] w-[24%]">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`absolute inset-x-0 h-[56px] md:h-[66px] ${paper}`} style={{ top: i * 12, left: i * 8, transform: `translateX(calc(${ramp(0.3 + i * 0.08, 0.5 + i * 0.08)} * 30px))`, opacity: `calc(1 - ${ramp(0.35 + i * 0.08, 0.55 + i * 0.08)} * 0.65)` }}>
            <i className="absolute inset-x-0 top-0 h-1/2 border-b border-[#2b2620]/20 [clip-path:polygon(0_0,100%_0,50%_100%)] bg-[#2b2620]/10" />
          </div>
        ))}
      </div>
      <Flow at={0.42} />
      {/* …arriving in the inbox, each one checked. */}
      <div className="absolute top-[12%] right-[6%] w-[48%] rounded-[12px] border border-snow/12 bg-[#141414] p-3">
        <span className="text-[10px] text-snow/50 md:text-[11px]">{w.inbox[lang]}</span>
        <div className="mt-2 space-y-2">
          {w.mails[lang].split("|").map((m, i) => (
            <div key={m} className="flex items-center gap-2 rounded-[8px] border border-snow/8 px-2.5 py-2" style={fadeUp(0.45 + i * 0.1, 0.58 + i * 0.1, 10)}>
              <i className="block size-2 rounded-full bg-[#f2c18d]" />
              <span className="truncate text-[10px] text-snow/85 md:text-[11px]">{m}</span>
              <span className="ml-auto shrink-0 rounded-full border border-[#f2c18d]/40 px-1.5 text-[8px] text-[#f2c18d] md:text-[9px]">✓ {w.spamFree[lang]}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  ),

  content: (lang) => (
    <>
      {/* A month, filling day by day… */}
      <div className="absolute top-[12%] left-[7%] w-[54%] rounded-[12px] border border-snow/12 bg-[#141414] p-3">
        <div className="grid grid-cols-7 gap-1 text-center text-[8px] text-snow/40 md:text-[9px]">
          {w.week[lang].split("|").map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {Array.from({ length: 28 }, (_, i) => {
            const post = [0, 2, 4].includes(i % 7);
            return (
              <div
                key={i}
                className={`aspect-square rounded-[4px] ${post ? "bg-[#f2c18d]" : "bg-snow/[0.06]"}`}
                style={post ? { opacity: ramp(0.2 + (i / 28) * 0.5, 0.3 + (i / 28) * 0.5) } : undefined}
              />
            );
          })}
        </div>
      </div>
      {/* …and one shoot day holding every shot. */}
      <div className="absolute right-[6%] bottom-[12%] w-[34%] rounded-[12px] border border-[#f2c18d]/35 bg-[#f2c18d]/[0.06] p-3" style={fadeUp(0.7, 0.85, 14)}>
        <span className="text-[10px] text-[#f2c18d] md:text-[11px]">🎬 {w.shoot[lang]}</span>
        <div className="mt-2 space-y-1.5">
          {[80, 60, 70].map((x, i) => (
            <i key={i} className="block h-[4px] rounded-full bg-snow/25" style={{ width: `${x}%` }} />
          ))}
        </div>
      </div>
    </>
  ),

  orders: (lang) => (
    <>
      {/* Two years of months rising and falling with the season, then this month's order, line by line. */}
      <svg viewBox="0 0 240 110" className="absolute top-[14%] left-[6%] h-[46%] w-[52%] overflow-visible">
        {[0.9, 1.3, 1.45, 1.4, 0.9, 0.7, 0.6, 0.7, 0.9, 1.0, 1.15, 1.3, 1.0, 1.4, 1.5, 1.45, 0.95, 0.75, 0.65, 0.75, 0.95, 1.05, 1.2, 1.35].map((h, i) => (
          <rect key={i} x={i * 10} y={110 - h * 60} width="6.5" height={h * 60} rx="2" fill="#f6f7f4" fillOpacity={0.08 + (i >= 21 ? 0.1 : 0)} style={{ opacity: ramp(0.05 + i * 0.01, 0.15 + i * 0.01) }} />
        ))}
        <path d="M3 64 C 30 30, 60 40, 75 70 S 110 80, 125 60 S 160 30, 180 40 S 220 70, 238 30" fill="none" stroke="#f2c18d" strokeWidth="2.5" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: `calc(1 - ${ramp(0.3, 0.6)})` }} />
      </svg>
      <div className="absolute inset-y-[12%] right-[6%] w-[36%] rounded-[14px] border border-snow/12 bg-[#121212] p-3 md:p-4" style={fadeUp(0.45, 0.65, 24)}>
        <p className="text-[10px] font-semibold tracking-[0.18em] text-snow/60 md:text-[11px]">{w.order[lang].toLocaleUpperCase(lang === "tr" ? "tr-TR" : "en-GB")}</p>
        <div className="mt-3 space-y-2.5">
          {w.orderLines[lang].split("|").map((name, r) => (
            <div key={name} className="flex items-center gap-2 text-[10px] text-snow/70 md:text-[11px]" style={{ opacity: ramp(0.6 + r * 0.07, 0.7 + r * 0.07) }}>
              <span className="truncate">{name}</span>
              <i className="ml-auto block h-[5px] rounded-full bg-[#f2c18d]/70" style={{ width: `${[46, 30, 58, 8][r]}%` }} />
            </div>
          ))}
        </div>
      </div>
    </>
  ),

  creatives: (lang) => (
    <>
      {/* Audiences across, angles down: every square an ad. */}
      <div className="absolute top-[12%] left-1/2 w-[78%] -translate-x-1/2">
        <div className="grid grid-cols-[3.2rem_repeat(3,1fr)] gap-1.5 md:grid-cols-[4rem_repeat(3,1fr)]">
          <span />
          {[0, 1, 2].map((i) => (
            <span key={i} className="grid h-5 place-items-center" style={{ opacity: ramp(0.15 + i * 0.05, 0.25 + i * 0.05) }}>
              <i className="block size-3 rounded-full bg-snow/35" />
            </span>
          ))}
          {w.angles[lang].split("|").map((a, r) => (
            <Fragment key={a}>
              <span className="self-center truncate text-[9px] text-snow/50 md:text-[10px]">{a}</span>
              {[0, 1, 2].map((c) => {
                const at = 0.3 + (r * 3 + c) * 0.05;
                const flagged = r === 2 && c === 1;
                return (
                  <div key={c} className={`rounded-[8px] border p-1.5 ${flagged ? "border-[#e8a07a]/60" : "border-snow/10"} bg-[#141414]`} style={fadeUp(at, at + 0.1, 8)}>
                    <i className="block h-[16px] rounded-[4px] bg-snow/10 md:h-[22px]" />
                    <i className="mt-1 block h-[3px] w-[80%] rounded-full bg-snow/35" />
                    <i className="mt-1 block h-[3px] w-[55%] rounded-full bg-snow/15" />
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </>
  ),
};
