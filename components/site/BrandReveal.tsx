"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { animate, AnimatePresence, m } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { continueClass, SaveToAccount } from "@/components/site/CreateFlow";
import { SitePreview } from "@/components/site/SitePreview";
import { SmartLink } from "@/components/ui/SmartLink";
import { useLang } from "@/lib/i18n/lang";
import { prefersReducedMotion } from "@/lib/scroll/engine";
import type { HookAnswers } from "@/lib/site/hooks";
import { defaultSite, defaultStyle, hasSite, industryOf, industryWords, revealCopy, revealLines, taglineOf, themes } from "@/lib/site/preview";
import { sitesFor } from "@/lib/site/create";
import { startCopy, type StartDraft } from "@/lib/site/start";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * The end of the start screen (owner's brief, December 2026): instead of a summary, the
 * brand is put together in front of them. A percentage fills while their own answers pass
 * one by one ("You asked for a website", "Fashion & Apparel"…), "Almost ready" near the end,
 * and behind it the brand's website builds up section by section on the template for the
 * kind of site and style they chose (SitePreview; with no website asked for, the brand's own
 * board: mark, name, colours, type). Then the veil lifts and the brand and its site stand
 * there, sharp and scrollable. It is a preview made on this device from their answers, and
 * says so; nothing is sent or built anywhere. Motion owns the veil and the lines; the
 * percentage is written to the DOM as it runs.
 */
export function BrandReveal({
  draft,
  hookAnswers,
  saved,
  onEdit,
  onClear,
}: {
  draft: StartDraft;
  hookAnswers: HookAnswers;
  saved: boolean;
  onEdit: () => void;
  onClear: () => void;
}) {
  const { lang } = useLang();
  const t = revealCopy;
  const lines = revealLines(draft, hookAnswers, lang);
  const [line, setLine] = useState(0);
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);
  const percent = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const run = useRef<{ stop: () => void; complete: () => void } | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  const name = draft.brand.name.trim() || (lang === "tr" ? "Markanız" : "Your brand");
  const withSite = hasSite(draft);
  const site = draft.site ?? sitesFor[draft.sector ?? "other"]?.[0]?.type ?? defaultSite;
  const style = draft.style ?? defaultStyle;
  const sector = draft.sector ?? "other";
  const tagline = taglineOf(draft, lang);

  useEffect(() => {
    const n = lines.length;
    const duration = prefersReducedMotion() ? 3 : Math.min(16, Math.max(7, n * 1.6));
    const a = animate(0, 100, {
      duration,
      ease: [0.45, 0.05, 0.4, 1],
      onUpdate: (p) => {
        if (percent.current) percent.current.textContent = lang === "tr" ? `%${Math.round(p)}` : `${Math.round(p)}%`;
        if (bar.current) bar.current.style.transform = `scaleX(${p / 100})`;
        setLine(p >= 100 ? n + 1 : p >= 90 ? n : Math.min(n - 1, Math.floor((p / 90) * n)));
        setShown(Math.min(5, Math.floor(p / 18) + 1));
      },
      onComplete: () => setDone(true),
    });
    run.current = a;
    return () => a.stop();
    // Runs once per visit to the end: the lines are read as they were on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setReady(true), prefersReducedMotion() ? 200 : 900);
    return () => window.clearTimeout(id);
  }, [done]);

  useEffect(() => {
    if (ready) editButton.current?.focus({ preventScroll: true });
  }, [ready]);

  const words = [...lines, t.almost[lang], t.ready[lang]];

  return (
    <div className="flex h-full w-[min(68rem,100%)] flex-col items-center gap-[clamp(0.75rem,2vh,1.25rem)]">
      <div className="-mx-[1.2em] -my-[0.5em] overflow-hidden px-[1.2em] pt-[0.5em] pb-[0.6em] text-center">
        <AnimatePresence mode="wait" initial={false}>
          <m.h1
            key={ready ? "ready" : "building"}
            id="create-title"
            className="dream-lines font-serif text-[clamp(1.9rem,1.1rem+2.6vw,3.6rem)] leading-[1.05] text-balance"
            initial={{ y: "105%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "-35%", opacity: 0 }}
            transition={{ duration: 0.7, ease }}
          >
            {ready ? (draft.brand.name.trim() ? name : t.readyTitle[lang]) : t.building[lang]}
          </m.h1>
        </AnimatePresence>
      </div>

      {/* The brand's site (or board), building up behind the veil, then theirs to scroll. */}
      <div data-reveal={ready ? "ready" : "building"} className="dream-box relative min-h-0 w-full flex-1 overflow-hidden rounded-[1.5rem]">
        <div className="flex items-center gap-3 border-b border-snow/15 px-4 py-2.5 text-[0.78rem] text-snow/75">
          <span className="truncate">{name}</span>
          <span className="ml-auto rounded-full border border-snow/30 px-2.5 py-0.5">{t.preview[lang]}</span>
        </div>
        <Scaled scroll={ready}>
          {withSite ? (
            <SitePreview site={site} style={style} sector={sector} name={name} tagline={tagline} lang={lang} shown={ready ? 99 : shown} />
          ) : (
            <BrandBoard draft={draft} name={name} tagline={tagline} lang={lang} shown={ready ? 99 : shown} />
          )}
        </Scaled>

        <AnimatePresence>
          {!ready ? (
            <m.div
              key="veil"
              className="absolute inset-0 top-[2.6rem] grid place-items-center bg-[rgba(12,16,24,0.55)] backdrop-blur-[6px]"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease }}
            >
              <div className="w-[min(30rem,calc(100%-2.5rem))] text-center">
                <span ref={percent} className="block font-serif text-[clamp(3.6rem,2.4rem+4vw,6.5rem)] leading-none tabular-nums" aria-hidden>
                  {lang === "tr" ? "%0" : "0%"}
                </span>
                <span aria-hidden className="mt-5 block h-[3px] overflow-hidden rounded-full bg-snow/20">
                  <span ref={bar} className="block h-full origin-left rounded-full bg-[#f2c18d]" style={{ transform: "scaleX(0)" }} />
                </span>
                <div className="mt-5 h-[3.4rem] overflow-hidden" aria-live="polite">
                  <AnimatePresence mode="wait" initial={false}>
                    <m.p
                      key={line}
                      data-reveal-line
                      className="text-[1.05rem] leading-snug text-snow md:text-[1.2rem]"
                      initial={{ y: 22, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -16, opacity: 0 }}
                      transition={{ duration: 0.3, ease }}
                    >
                      {words[Math.min(line, words.length - 1)]}
                    </m.p>
                  </AnimatePresence>
                </div>
                <button
                  type="button"
                  onClick={() => run.current?.complete()}
                  className="mt-2 rounded-full px-3 py-2 text-[0.85rem] text-snow/70 underline-offset-4 transition-colors hover:text-snow hover:underline"
                >
                  {t.showNow[lang]}
                </button>
              </div>
            </m.div>
          ) : null}
        </AnimatePresence>
      </div>

      <m.div
        className="grid w-full gap-3"
        initial={false}
        animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 12 }}
        transition={{ duration: 0.6, ease, delay: ready ? 0.3 : 0 }}
        style={{ visibility: ready ? "visible" : "hidden" }}
      >
        <p data-reveal-note className="text-center text-[0.85rem] leading-relaxed text-snow/80">
          {saved ? t.note[lang] : t.noteUnsaved[lang]}
        </p>
        {isSupabaseConfigured() ? (
          <div className="dream-box rounded-2xl px-4 pb-4">
            <SaveToAccount draft={{ ...draft, finished: true }} />
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[auto_auto_1fr] sm:items-center">
          <button
            ref={editButton}
            type="button"
            onClick={onEdit}
            className="create-back flex items-center justify-center gap-1.5 rounded-full px-4 py-3 text-snow/90 transition-colors hover:text-snow"
          >
            <ArrowLeft aria-hidden className="size-[18px]" strokeWidth={1.8} />
            {startCopy.edit[lang]}
          </button>
          <button
            type="button"
            onClick={onClear}
            className="create-back rounded-full px-4 py-3 text-snow/75 underline-offset-4 transition-colors hover:text-snow hover:underline"
          >
            {startCopy.clear[lang]}
          </button>
          <SmartLink href="/#ecosystem" className={`${continueClass} col-span-2 py-3 sm:col-span-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-snow`}>
            {startCopy.explore[lang]}
            <ArrowRight aria-hidden className="size-[18px]" strokeWidth={1.8} />
          </SmartLink>
        </div>
      </m.div>
    </div>
  );
}

/**
 * Draws a page at a fixed width (a desktop page on wide screens, a phone page on narrow ones)
 * and scales it to the frame, so the template looks as it will, only smaller.
 */
function Scaled({ children, scroll }: { children: ReactNode; scroll: boolean }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1200, s: 1, h: 0 });

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const width = o.clientWidth;
      const w = width < 640 ? 400 : 1200;
      setBox({ w, s: width / w, h: i.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer} data-lenis-prevent className={`absolute inset-0 top-[2.6rem] ${scroll ? "overflow-y-auto" : "overflow-hidden"}`}>
      <div style={{ height: box.h * box.s }}>
        <div
          ref={inner}
          className="@container"
          style={
            {
              width: box.w,
              transform: `scale(${box.s})`,
              transformOrigin: "0 0",
            } as CSSProperties
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** With no website asked for: the brand itself, its mark, name, line, colours and type. */
function BrandBoard({ draft, name, tagline, lang, shown }: { draft: StartDraft; name: string; tagline: string; lang: "en" | "tr"; shown: number }) {
  const th = themes[draft.style ?? defaultStyle];
  const head = th.serif ? "font-serif font-normal" : "font-sans font-semibold tracking-[-0.02em]";
  const industry = industryOf(draft, lang) || (industryWords.other.kicker[lang] as string);
  const swatches = [th.bg, th.surface, th.accent, th.ink];
  const fade = (i: number): CSSProperties => ({
    opacity: shown > i ? 1 : 0,
    transform: shown > i ? "none" : "translateY(18px)",
  });
  return (
    <div className="@container min-h-[640px] px-8 py-12 @3xl:px-16 @3xl:py-16" style={{ background: th.bg, color: th.ink }}>
      <div className="grid gap-10 @3xl:grid-cols-[1.2fr_1fr] @3xl:items-center">
        <div className="transition-[opacity,transform] duration-700" style={fade(1)}>
          <span
            className={`${head} grid size-28 place-items-center rounded-full text-[56px] @3xl:size-36 @3xl:text-[72px]`}
            style={{
              background: th.pictures[0],
              color: th.dark ? th.ink : th.ink,
            }}
          >
            {name.charAt(0).toLocaleUpperCase(lang === "tr" ? "tr" : "en")}
          </span>
          <h2 className={`${head} mt-8 text-[56px] leading-[1] @3xl:text-[96px]`}>{name}</h2>
          <p className="mt-3 text-[14px]" style={{ color: th.muted }}>
            {industry}
          </p>
          <p className="mt-6 max-w-[34rem] text-[18px] leading-relaxed @3xl:text-[21px]" style={{ color: th.muted }}>
            {tagline}
          </p>
        </div>
        <div className="grid gap-8">
          <div className="transition-[opacity,transform] duration-700" style={fade(2)}>
            <p className="text-[13px]" style={{ color: th.muted }}>
              {revealCopy.palette[lang]}
            </p>
            <div className="mt-3 flex gap-3">
              {swatches.map((c) => (
                <span
                  key={c}
                  className="size-16 rounded-full border @3xl:size-20"
                  style={{
                    background: c,
                    borderColor: `color-mix(in srgb, ${th.ink} 15%, transparent)`,
                  }}
                />
              ))}
            </div>
          </div>
          <div className="transition-[opacity,transform] duration-700" style={fade(3)}>
            <p className="text-[13px]" style={{ color: th.muted }}>
              {revealCopy.type[lang]}
            </p>
            <p className={`${head} mt-2 text-[72px] leading-none`}>Aa</p>
          </div>
          <div className="grid grid-cols-3 gap-3 transition-[opacity,transform] duration-700" style={fade(4)}>
            {th.pictures.slice(1).map((p) => (
              <span key={p} className="aspect-square" style={{ background: p, borderRadius: th.radius }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
