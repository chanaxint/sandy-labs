"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { useLang } from "@/lib/i18n/lang";
import { exploreCta, type Phrase, type Place } from "@/lib/journey/story";
import { fitPhrases } from "@/lib/journey/fit";
import { storyStore } from "@/lib/journey/storyStore";
import { openCreate } from "@/lib/site/create";
import { SmartLink } from "@/components/ui/SmartLink";
import { homeHref } from "@/lib/site/nav";

/** Position and text size as CSS variables: `--m*` on phones, `--d*` from the md breakpoint. */
function placeVars(mobile: Place, desktop: Place): CSSProperties {
  const v = (p: Place, k: "top" | "right" | "bottom" | "left") => p[k] ?? "auto";
  return {
    "--mt": v(mobile, "top"),
    "--mr": v(mobile, "right"),
    "--mb": v(mobile, "bottom"),
    "--ml": v(mobile, "left"),
    "--dt": v(desktop, "top"),
    "--dr": v(desktop, "right"),
    "--db": v(desktop, "bottom"),
    "--dl": v(desktop, "left"),
    "--ts-m": mobile.scale ?? 1,
    "--ts-d": desktop.scale ?? 1,
  } as CSSProperties;
}

const sizeClass: Record<NonNullable<Phrase["size"]>, string> = {
  statement: "story-text-statement",
  giant: "story-text-giant",
  final: "story-text-final",
};

const alignClass = (p: Place, desktop: boolean) => {
  const prefix = desktop ? "md:" : "";
  return p.align === "center" ? `${prefix}text-center` : p.align === "right" ? `${prefix}text-right` : `${prefix}text-left`;
};

/**
 * One phrase of the story over the film: rendered hidden, at its place for desktop and
 * phones, and shown at its moment by the story timeline (lib/journey/storyTimeline.ts)
 * or, for the jump, by its beat (lib/journey/jumpBeat.ts). Lines animate as whole
 * lines (`data-line`), each in its own mask when the phrase reveals with one.
 * In the Studio's edit mode only the selected phrase shows, still, and can be dragged.
 */
export function CinematicTextOverlay({
  phrase,
  lines,
  ctaLabel,
  exploreLabel,
  studio,
}: {
  phrase: Phrase;
  lines: string[];
  ctaLabel?: string;
  exploreLabel?: string;
  studio?: "selected" | "hidden";
}) {
  const first = phrase.in === 0 && phrase.shown === 0;
  const masked = phrase.enter === "mask" || phrase.enter === "statement";

  return (
    <div
      data-phrase-place={phrase.id}
      data-studio={studio}
      className={`absolute [top:var(--mt)] [right:var(--mr)] [bottom:var(--mb)] [left:var(--ml)] md:[top:var(--dt)] md:[right:var(--dr)] md:[bottom:var(--db)] md:[left:var(--dl)] ${
        phrase.mobile.centerY ? "-translate-y-1/2" : "translate-y-0"
      } ${phrase.desktop.centerY ? "md:-translate-y-1/2" : "md:translate-y-0"} ${first && !studio ? "story-intro" : ""}`}
      style={placeVars(phrase.mobile, phrase.desktop)}
    >
      <div
        data-story={phrase.id}
        data-tone={phrase.tone}
        data-veil={phrase.veil ? "" : undefined}
        style={phrase.ink ? ({ "--story-ink": phrase.ink[phrase.tone] } as CSSProperties) : undefined}
        // Hidden until its moment (the opening phrase is visible from the start).
        className={`story ${first ? "" : "invisible opacity-0"}`}
      >
        <p
          className={`story-text ${phrase.size ? sizeClass[phrase.size] : ""} ${alignClass(phrase.mobile, false)} ${alignClass(
            phrase.desktop,
            true,
          )}`}
        >
          {lines.map((line, i) =>
            masked ? (
              <span key={i} className="story-mask">
                <span data-line className="story-line">
                  {line}
                </span>
              </span>
            ) : (
              <span key={i} data-line className="story-line">
                {line}
              </span>
            ),
          )}
        </p>
        {ctaLabel ? (
          <div
            data-line
            className={`mt-9 flex flex-wrap gap-3 md:mt-11 ${phrase.mobile.align === "center" ? "justify-center" : ""} ${
              phrase.desktop.align === "center" ? "md:justify-center" : "md:justify-start"
            }`}
          >
            {/* Opens the first step of Create my website (components/site/CreateFlow.tsx). */}
            <button type="button" onClick={() => openCreate()} className="story-cta pointer-events-auto">
              {ctaLabel}
            </button>
            {/* The ecosystem's services, on the home page after the journey. */}
            {exploreLabel ? (
              <SmartLink href={homeHref("ecosystem")} className="story-cta story-cta-quiet pointer-events-auto">
                {exploreLabel}
              </SmartLink>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Every phrase of the story, in the selected language. When the language or the phrases
 * change, the lines are new elements, so the timeline is told to rebuild (`story:change`).
 */
export function StoryOverlays() {
  const { lang } = useLang();
  const { phrases, cta, studio } = useSyncExternalStore(storyStore.subscribe, storyStore.get, storyStore.get);
  const root = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (root.current) fitPhrases(root.current);
    if (mounted.current) root.current?.dispatchEvent(new Event("story:change", { bubbles: true }));
    mounted.current = true;
  }, [lang, phrases, cta, studio]);

  // Fit again when the screen changes size, and once the fonts are in (they change widths).
  useEffect(() => {
    const fit = () => root.current && fitPhrases(root.current);
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const editing = studio.mode === "edit";
  return (
    <div ref={root} data-story-layer className="pointer-events-none absolute inset-0 z-10">
      {phrases.map((p) => (
        <CinematicTextOverlay
          key={p.id}
          phrase={p}
          lines={p.text[lang]}
          ctaLabel={p.id === "final" ? cta[lang] : undefined}
          exploreLabel={p.id === "final" ? exploreCta[lang] : undefined}
          studio={editing ? (p.id === studio.selected ? "selected" : "hidden") : undefined}
        />
      ))}
    </div>
  );
}
