"use client";

import { ArrowLeft, Maximize2, X } from "lucide-react";
import { animate, AnimatePresence, m } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SitePreview } from "@/components/site/SitePreview";
import { useLang } from "@/lib/i18n/lang";
import { getLenis, prefersReducedMotion } from "@/lib/scroll/engine";
import type { HookAnswers } from "@/lib/site/hooks";
import { defaultSite, defaultStyle, hasSite, industryOf, industryWords, revealCopy, revealLines, taglineOf, themes } from "@/lib/site/preview";
import { sitesFor } from "@/lib/site/create";
import { startCopy, type StartDraft } from "@/lib/site/start";

const ease = [0.22, 1, 0.36, 1] as const;

/** As in JourneyDebug: on in development or a build with NEXT_PUBLIC_TEST_HOOKS=1, dropped otherwise. */
const testHooksEnabled = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_TEST_HOOKS === "1";

/** How long the brand takes to be put together (seconds), and from where the preview comes in. */
const DURATION = 60;
const DURATION_REDUCED = 8;
const PREVIEW_FROM = 88;

/**
 * The end of the start screen (owner's brief, December 2026): the brand is put together in
 * front of them, slowly (about a minute). Over the video alone, in the middle of the screen:
 * a percentage filling while their own answers pass one by one ("You asked for a website",
 * "Fashion & Apparel"…), "Almost ready" near the end. Only then does the brand's website (or,
 * with no website asked for, its board) come in, out of a blur, on the template for the kind
 * of site and style they chose (SitePreview). Then it stands alone, scrollable, with only
 * "Edit my answers" under it. It is made on this device from their answers; nothing is sent.
 * Motion owns the lines; the percentage, the bar and the preview's blur are written to the DOM
 * as the one tween runs.
 */
export function BrandReveal({ draft, hookAnswers, onEdit }: { draft: StartDraft; hookAnswers: HookAnswers; onEdit: () => void }) {
  const { lang } = useLang();
  const t = revealCopy;
  const lines = revealLines(draft, hookAnswers, lang);
  const [line, setLine] = useState(0);
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);
  /** The preview opened over the whole screen (a click on it once it stands). */
  const [full, setFull] = useState(false);
  const percent = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const run = useRef<{ complete: () => void } | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  const name = draft.brand.name.trim() || (lang === "tr" ? "Markanız" : "Your brand");
  const withSite = hasSite(draft);
  const site = draft.site ?? sitesFor[draft.sector ?? "other"]?.[0]?.type ?? defaultSite;
  const style = draft.style ?? defaultStyle;
  const sector = draft.sector ?? "other";
  const tagline = taglineOf(draft, lang);

  useEffect(() => {
    const n = lines.length;
    const a = animate(0, 100, {
      duration: prefersReducedMotion() ? DURATION_REDUCED : DURATION,
      ease: [0.3, 0, 0.45, 1],
      onUpdate: (p) => {
        if (percent.current) percent.current.textContent = lang === "tr" ? `%${Math.floor(p)}` : `${Math.floor(p)}%`;
        if (bar.current) bar.current.style.transform = `scaleX(${p / 100})`;
        setLine(p >= 100 ? n + 1 : p >= 90 ? n : Math.min(n - 1, Math.floor((p / 90) * n)));
        // Nothing behind until "Almost ready"; then the brand's site comes in out of a blur.
        const k = Math.max(0, (p - PREVIEW_FROM) / (100 - PREVIEW_FROM));
        if (frame.current) {
          frame.current.style.opacity = String(k);
          frame.current.style.filter = k >= 1 ? "none" : `blur(${(1 - k) * 28}px)`;
        }
        setShown(k > 0 ? 99 : 0);
      },
      onComplete: () => setDone(true),
    });
    run.current = a;
    // Tests only (development or a build with test hooks): finish at once instead of waiting a minute.
    if (testHooksEnabled) (window as unknown as { __reveal?: { finish: () => void } }).__reveal = { finish: () => a.complete() };
    return () => a.stop();
    // Runs once per visit to the end: the lines are read as they were on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setReady(true), prefersReducedMotion() ? 200 : 1400);
    return () => window.clearTimeout(id);
  }, [done]);

  useEffect(() => {
    if (ready) editButton.current?.focus({ preventScroll: true });
  }, [ready]);

  const words = [...lines, t.almost[lang], t.ready[lang]];
  const page = withSite ? (
    <SitePreview site={site} style={style} sector={sector} name={name} tagline={tagline} lang={lang} shown={shown} />
  ) : (
    <BrandBoard draft={draft} name={name} tagline={tagline} lang={lang} shown={shown} />
  );

  return (
    <div className="relative flex h-full w-[min(72rem,100%)] flex-col items-center gap-3">
      <h1 id="create-title" className="sr-only">
        {ready ? (draft.brand.name.trim() ? `${name}: ${t.preview[lang]}` : t.readyTitle[lang]) : t.building[lang]}
      </h1>

      {/* The brand's site (or board): nothing until "Almost ready", then out of a blur, then theirs to scroll. */}
      <div
        ref={frame}
        data-reveal={ready ? "ready" : "building"}
        aria-label={t.preview[lang]}
        onClick={ready ? () => setFull(true) : undefined}
        className={`relative min-h-0 w-full flex-1 overflow-hidden rounded-[1.25rem] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] ${ready ? "cursor-zoom-in" : ""}`}
        style={{ opacity: 0, filter: "blur(28px)" }}
      >
        <Scaled scroll={ready}>{page}</Scaled>
        {/* Once it stands, a click opens it over the whole screen. */}
        {ready ? (
          <button
            type="button"
            onClick={() => setFull(true)}
            aria-label={t.openFull[lang]}
            title={t.openFull[lang]}
            className="absolute right-3 bottom-3 z-[1] flex items-center gap-1.5 rounded-full bg-[rgba(12,16,24,0.62)] px-3.5 py-2 text-[0.82rem] text-snow backdrop-blur-sm transition-colors hover:bg-[rgba(12,16,24,0.8)]"
          >
            <Maximize2 aria-hidden className="size-[15px]" strokeWidth={1.8} />
            {t.openFull[lang]}
          </button>
        ) : null}
      </div>

      {/* The loading words, in the middle of the screen. */}
      <AnimatePresence>
        {!ready ? (
          <m.div
            key="loading"
            className="pointer-events-none absolute inset-0 z-10 grid place-items-center px-6"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1, ease }}
          >
            <div className="dream-lines pointer-events-auto w-[min(34rem,100%)] text-center">
              <span ref={percent} className="block font-serif text-[clamp(4rem,2.6rem+5vw,7.5rem)] leading-none tabular-nums" aria-hidden>
                {lang === "tr" ? "%0" : "0%"}
              </span>
              <span aria-hidden className="mt-6 block h-[3px] overflow-hidden rounded-full bg-snow/25">
                <span ref={bar} className="block h-full origin-left rounded-full bg-[#f2c18d]" style={{ transform: "scaleX(0)" }} />
              </span>
              <div className="mt-6 h-[4rem] overflow-hidden" aria-live="polite">
                <AnimatePresence mode="wait" initial={false}>
                  <m.p
                    key={line}
                    data-reveal-line
                    className="font-serif text-[clamp(1.35rem,1.1rem+0.9vw,1.9rem)] leading-snug text-snow"
                    initial={{ y: 26, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -18, opacity: 0 }}
                    transition={{ duration: 0.6, ease }}
                  >
                    {words[Math.min(line, words.length - 1)]}
                  </m.p>
                </AnimatePresence>
              </div>
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>{full ? <FullScreen key="full" onClose={() => setFull(false)} label={t.closeFull[lang]}>{page}</FullScreen> : null}</AnimatePresence>

      <m.div initial={false} animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 10 }} transition={{ duration: 0.7, ease, delay: ready ? 0.2 : 0 }} style={{ visibility: ready ? "visible" : "hidden" }}>
        <button
          ref={editButton}
          type="button"
          onClick={onEdit}
          className="create-back flex items-center justify-center gap-1.5 rounded-full px-5 py-3 text-snow/90 transition-colors hover:text-snow"
        >
          <ArrowLeft aria-hidden className="size-[18px]" strokeWidth={1.8} />
          {startCopy.edit[lang]}
        </button>
      </m.div>
    </div>
  );
}

/**
 * Draws a page at a fixed width (a desktop page on wide screens, a phone page on narrow ones)
 * and scales it to the frame, so the template looks as it will, only smaller.
 */
function Scaled({ children, scroll, native = false }: { children: ReactNode; scroll: boolean; native?: boolean }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1200, s: 1, h: 0 });

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const width = o.clientWidth;
      // Over the whole screen on a wide one, the page is drawn at the screen's own width.
      const w = width < 640 ? 400 : native && width >= 1024 ? Math.min(width, 1680) : 1200;
      setBox({ w, s: width / w, h: i.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [native]);

  return (
    <div ref={outer} data-lenis-prevent className={`absolute inset-0 ${scroll ? "overflow-y-auto" : "overflow-hidden"}`}>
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

/** The preview over the whole screen: scrollable, closed with its button or Escape. */
function FullScreen({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const lenis = getLenis();
    lenis?.stop();
    close.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lenis?.start();
    };
  }, [onClose]);
  return (
    <m.div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      data-reveal-full
      className="fixed inset-0 z-[70] bg-[#0c1018]"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.45, ease }}
    >
      <Scaled scroll native>
        {children}
      </Scaled>
      <button
        ref={close}
        type="button"
        onClick={onClose}
        className="absolute right-5 bottom-5 flex items-center gap-1.5 rounded-full bg-[rgba(12,16,24,0.78)] px-4 py-2.5 text-[0.88rem] text-snow shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] backdrop-blur-sm transition-colors hover:bg-[rgba(12,16,24,0.92)]"
      >
        <X aria-hidden className="size-[17px]" strokeWidth={1.8} />
        {label}
      </button>
    </m.div>
  );
}
