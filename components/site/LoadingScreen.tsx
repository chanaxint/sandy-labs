"use client";

import { useEffect, useRef, useState } from "react";
import { mark } from "@/lib/brand/logo";
import { filmStatus } from "@/lib/journey/film";
import { markLanded, openingStatus } from "@/lib/site/opening";
import { gsap, prefersReducedMotion } from "@/lib/scroll/engine";

/** Shown at least this long (s), so it never just flashes. */
const minSeconds = 1.4;
/** Never longer than this (s): the poster stands in while the film keeps loading. */
const maxSeconds = 8;
/** The mark's height (px) and its line width on screen (px). */
const size = 44;
const linePx = 1.1;

/**
 * The first thing on screen: white, with the island mark small at the centre, its lines
 * drawn round and round, chasing each other. It fades once the film has drawn its first
 * frame, or the home opening's picture and clip are ready (rendered on the server, so it
 * is there before anything loads). Not in the Studio. On the home page (owner's brief,
 * December 2026) the mark doesn't fade: its lines close, the white falls away, and it grows
 * into the opening's own mark over the clouds (`[data-opening-mark]`, `markLanded`).
 */
export function LoadingScreen() {
  const [phase, setPhase] = useState<"on" | "leaving" | "off">("on");
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const studio = new URLSearchParams(location.search).has("studio");
    const start = performance.now();
    const check = () => {
      const t = (performance.now() - start) / 1000;
      if (!studio && (t < minSeconds || (filmStatus.mode === "poster" && !openingStatus.ready && t < maxSeconds))) return;
      gsap.ticker.remove(check);
      if (studio) {
        markLanded.land();
        return setPhase("off");
      }
      const target = document.querySelector<HTMLElement>("[data-opening-mark]");
      const root = rootRef.current;
      const svg = svgRef.current;
      if (!target || !root || !svg || prefersReducedMotion()) {
        markLanded.land();
        return setPhase("leaving");
      }
      fly(root, svg, target, () => setPhase("off"));
    };
    gsap.ticker.add(check);
    return () => gsap.ticker.remove(check);
  }, []);

  if (phase === "off") return null;
  const line = (linePx * mark.height) / size;
  return (
    <div
      ref={rootRef}
      role="status"
      aria-label="Loading"
      className={`loading-screen ${phase === "leaving" ? "is-leaving" : ""}`}
      onTransitionEnd={(e) => e.target === e.currentTarget && phase === "leaving" && setPhase("off")}
    >
      <svg ref={svgRef} viewBox={`0 0 ${mark.width} ${mark.height}`} style={{ height: size }} aria-hidden fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {mark.loops.map((l, i) => (
          <g key={i} strokeWidth={line}>
            <path d={l.d} pathLength={1} className="loading-base" />
            <path d={l.d} pathLength={1} className="loading-run" style={{ animationDelay: `${-i * 0.45}s` }} />
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * The loading mark grows into the opening's: its running lines close into the whole mark,
 * the white falls away behind it, and it moves and scales onto `target` while turning the
 * target's colour; there the opening's own mark takes over (`markLanded`).
 */
function fly(root: HTMLElement, svg: SVGSVGElement, target: HTMLElement, done: () => void) {
  const from = svg.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const colour = getComputedStyle(target).color;
  const tl = gsap.timeline({ onComplete: done });
  // The lines close: the running dashes give way to the whole mark.
  tl.to(svg.querySelectorAll(".loading-run"), { opacity: 0, duration: 0.35, ease: "power1.out" }, 0);
  tl.to(svg.querySelectorAll(".loading-base"), { opacity: 1, duration: 0.35, ease: "power1.out" }, 0);
  // The white falls away; the clouds come up behind the mark.
  tl.to(root, { backgroundColor: "rgba(255,255,255,0)", duration: 1, ease: "power2.inOut" }, 0.25);
  tl.to(
    svg,
    {
      x: to.left + to.width / 2 - (from.left + from.width / 2),
      y: to.top + to.height / 2 - (from.top + from.height / 2),
      scale: to.height / from.height,
      color: colour,
      duration: 1.25,
      ease: "power3.inOut",
    },
    0.3,
  );
  // Arrived: the opening's own mark (its line weights, its shadow) takes over.
  tl.call(() => markLanded.land(), undefined, 1.4);
  tl.to(svg, { opacity: 0, duration: 0.3, ease: "none" }, 1.45);
}
