"use client";

import { ScrollScene } from "@/components/scroll/ScrollScene";
import { useLang } from "@/lib/i18n/lang";
import { prefersReducedMotion } from "@/lib/scroll/engine";
import { home } from "@/lib/site/home";
import { whatWeDo } from "@/lib/site/whatWeDo";
import type { CSSProperties, ReactNode } from "react";

const { media, length, rise, focusX } = whatWeDo;
const { eyebrow, title } = home.introduction;

/** The village rises a little over the valley as the scene goes on (none with reduced motion). */
function villageRise(tl: gsap.core.Timeline, stage: HTMLElement) {
  const village = stage.querySelector("[data-village]");
  if (!village || prefersReducedMotion()) return;
  tl.fromTo(village, { yPercent: 0 }, { yPercent: -rise * 100, ease: "none", duration: 1 });
}

/**
 * The valley at dawn (the user's painting), bottom-aligned and as wide as the screen (on narrow
 * screens as wide as keeps the whole village in view, its sky going on above); while the stage is
 * pinned, only the village and its hill rise a little, as a layer of their own, their hill going
 * on below so nothing opens under it. Its words come as children. Used as the bots page's opening
 * (owner's brief, December 2026) and by the home introduction (kept, off the page).
 */
export function ValleyOpening({ id, eager = false, continues = false, children }: { id: string; eager?: boolean; continues?: boolean; children: ReactNode }) {
  const load = eager ? "eager" : "lazy";
  return (
    <ScrollScene id={id} length={length} timeline={villageRise} className="wwd-sky">
      <div
        className="wwd-frame absolute bottom-0"
        style={{ "--focus": focusX, aspectRatio: `${media.valley.width} / ${media.valley.height}` } as CSSProperties}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a layer of a hand-built composition */}
        <img
          alt=""
          src={media.valley.src}
          width={media.valley.width}
          height={media.valley.height}
          loading={load}
          fetchPriority={eager ? "high" : undefined}
          decoding="async"
          className="absolute inset-0 block size-full"
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- a layer of a hand-built composition */}
        <img
          alt=""
          data-village
          src={media.village.src}
          width={media.village.width}
          height={media.village.height}
          loading={load}
          decoding="async"
          className="absolute top-0 left-0 block h-auto w-full will-change-transform"
        />
      </div>
      {/* The valley's floor melts into the ivory page that follows, unless the earth goes on under it (ValleyEarth). */}
      {continues ? null : <div aria-hidden className="absolute inset-x-0 bottom-0 h-[16%] bg-gradient-to-b from-transparent to-ivory" />}
      {children}
    </ScrollScene>
  );
}

/**
 * The earth under the valley (scripts/what-we-do/build-earth.py): the painting's hill carried on,
 * then soil and rock going down into black. Laid exactly like the painting's frame (same width
 * and offset), so it goes on from the painting's foot with no cut; its children stand on it.
 */
export function ValleyEarth({ children }: { children: ReactNode }) {
  const { earth } = media;
  return (
    <div className="relative -mt-px overflow-hidden" style={{ background: whatWeDo.night }}>
      <div
        aria-hidden
        className="wwd-earth absolute top-0"
        style={{ "--focus": focusX, aspectRatio: `${earth.width} / ${earth.height}` } as CSSProperties}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a layer of a hand-built composition */}
        <img alt="" src={earth.src} width={earth.width} height={earth.height} loading="lazy" decoding="async" className="block size-full" />
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

/** The home introduction's opening (off the home page now; kept for later). */
export function WhatWeDo() {
  const { lang } = useLang();
  return (
    <ValleyOpening id="what-we-do">
      <div className="absolute top-[clamp(6.5rem,17vh,11rem)] right-6 left-6 text-ink md:right-auto md:left-[clamp(1.5rem,6vw,6.5rem)] md:max-w-[44rem]">
        <p className="eyebrow text-ink/70">{eyebrow[lang]}</p>
        <h2 id="introduction-title" className="display-1 mt-5">
          {title[lang]}
        </h2>
      </div>
    </ValleyOpening>
  );
}
