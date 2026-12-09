"use client";

import { useEffect, useRef } from "react";
import { journeyConfig } from "@/lib/journey/config";
import { filmStatus } from "@/lib/journey/film";
import { questionStore } from "@/lib/journey/questions";
import { jumpStatus } from "@/lib/journey/jumpBeat";
import { goToFrame, scrollForFrame } from "@/lib/journey/navigate";
import { frameAt, paceAt, progressAt } from "@/lib/journey/pace";
import { getLenis, gsap } from "@/lib/scroll/engine";

/**
 * Whether this build carries the tuning panel and the test hooks (`window.__journey`,
 * `__jump`, `__pace`): always in development, and in a production build only when it was
 * made with NEXT_PUBLIC_TEST_HOOKS=1 (`npm run test:e2e` does that). Both are inlined at
 * build time, so a normal production build drops the panel's code altogether and `?debug`
 * does nothing there.
 */
export const testHooksEnabled = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_TEST_HOOKS === "1";

/**
 * Tuning panel for the journey film: hidden unless the URL has `?debug` (also what the
 * browser tests open), and only in builds with test hooks (above). Updated from the shared
 * GSAP ticker, a few times a second.
 */
export function JourneyDebug() {
  return testHooksEnabled ? <DebugPanel /> : null;
}

function DebugPanel() {
  const out = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const enabled = params.has("debug") && !params.has("studio");
    if (!enabled || !out.current) return;
    out.current.hidden = false;
    // For browser tests.
    Object.assign(window, { __journey: filmStatus, __jump: jumpStatus, __questions: questionStore, __pace: { frameAt, progressAt, scrollFor: scrollForFrame, goTo: (f: number) => goToFrame(f) } });
    let last = 0;
    const tick = (time: number) => {
      if (time - last < 0.1 || !out.current) return;
      last = time;
      const s = filmStatus;
      const src = s.source;
      const lenis = getLenis();
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      out.current.textContent = [
        `progress   ${s.progress.toFixed(4)}`,
        `time       ${(s.target / s.fps).toFixed(2)}s / ${(s.frames / s.fps).toFixed(2)}s`,
        `frame      ${s.target.toFixed(2)} → shown ${Math.round(s.shown)} (${s.mode})`,
        `render     ${s.renderFps.toFixed(0)} fps`,
        `scroll     ${Math.round(scrollY)} / ${maxScroll}px`,
        `pace       ${paceAt(s.target)}vh per film second here   jump ${jumpStatus.state} (${jumpStatus.plays})`,
        `scrub      ${journeyConfig.scrub}   lenis lerp ${lenis?.options.lerp ?? "off"}`,
        `velocity   ${lenis ? lenis.velocity.toFixed(1) : "–"}`,
        `media      ${s.variant}`,
        src
          ? `loaded     ${((src.loadedBytes / src.totalBytes) * 100).toFixed(0)}% of ${(src.totalBytes / 1e6).toFixed(1)} MB (fill-in)`
          : "loaded     –",
        `demand     ${s.demand.toFixed(0)} frames/s   drawing ${s.renderer}   on screen ${s.size ?? "–"}p`,
        src ? `fill-in    decoded ${src.decoded}   cached ${src.cached}   queue ${src.decodeQueue}` : "fill-in    –",
        s.best
          ? `sharp      decoded ${s.best.decoded}   cached ${s.best.cached}   queue ${s.best.decodeQueue}   loaded ${((s.best.loadedBytes / s.best.totalBytes) * 100).toFixed(0)}%`
          : "sharp      –",
      ].join("\n");
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <pre
      ref={out}
      hidden
      data-journey-debug
      className="pointer-events-none fixed top-3 left-3 z-50 max-w-[calc(100vw-1.5rem)] rounded-md bg-black/60 px-3 py-2 font-mono text-[11px] leading-[1.45] break-words whitespace-pre-wrap text-white max-sm:text-[9px]"
    />
  );
}
