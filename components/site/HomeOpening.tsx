"use client";

import { useEffect, useRef, useState } from "react";
import { SandyMark, SandyWordmark } from "@/components/brand/SandyLogo";
import { useLang } from "@/lib/i18n/lang";
import { copy } from "@/lib/site/copy";
import { holdScroll, introStore, releaseScroll } from "@/lib/site/intro";
import { markLanded, openingMedia, openingStatus } from "@/lib/site/opening";
import { getLenis, gsap, prefersReducedMotion } from "@/lib/scroll/engine";

/** The start screen's video (StartHero), which the clip runs into. */
const startVideo = () => document.querySelector<HTMLVideoElement>("[data-start-video]");
/** The start screen's shade, words and box: they come in after the cut. */
const startUi = () => Array.from(document.querySelectorAll<HTMLElement>("#start > :not(video)"));

/**
 * The home page's opening (owner's brief, December 2026): after the loading screen, the full
 * logo over the clouds (the first frame of the owner's video) and "Get started": the loading
 * screen's mark grows into the logo's mark, then "Sandy Labs" is written in under it and the
 * button comes up (`markLanded`). Pressed, the
 * wordmark and the button fade, the mark goes up to its place in the header, and the camera
 * dives through the clouds onto the building, slows to rest on it and looks a moment, ending on the start screen video's first frame
 * (lib/site/opening.ts); that video (StartHero, held on that frame meanwhile) sets off from
 * there slowly and gathers to its own pace, and the start screen's words come in over it. The start screen stays
 * inert until then. Every load of the page starts with it; a link to a place on the page (a
 * hash) skips it. Reduced motion: a plain fade.
 */
export function HomeOpening() {
  const { lang } = useLang();
  const [phase, setPhase] = useState<"intro" | "leaving" | "gone">("intro");
  const videoRef = useRef<HTMLVideoElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // On arrival: the start screen waits behind (its video held where the clip will end), the
  // scroll is held, the header's mark hidden.
  useEffect(() => {
    if (location.hash) {
      openingStatus.ready = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL once on mount
      setPhase("gone");
      return;
    }
    const start = document.getElementById("start");
    start?.setAttribute("inert", "");
    const held = startVideo();
    if (held) {
      held.pause();
      held.currentTime = (openingMedia.handoverFrame + 0.5) / openingMedia.fps;
    }
    introStore.set("intro");
    const hold = () => {
      if (introStore.get() !== "intro") return gsap.ticker.remove(hold);
      if (!getLenis()) return;
      holdScroll();
      gsap.ticker.remove(hold);
    };
    gsap.ticker.add(hold);

    // Ready for the loading screen once the picture is in and the clip can play through.
    const video = videoRef.current;
    let picture = false;
    let clip = !video || video.readyState >= 4;
    const check = () => {
      if (picture && clip) openingStatus.ready = true;
    };
    const img = new Image();
    img.onload = img.onerror = () => {
      picture = true;
      check();
    };
    img.src = openingMedia.poster;
    const onClip = () => {
      clip = true;
      check();
    };
    video?.addEventListener("canplaythrough", onClip);
    video?.addEventListener("error", onClip);
    check();

    // The loading screen's mark grows into this one; then "Sandy Labs" is written under it
    // and "Get started" comes up. Hidden until then (under the loading screen).
    const mark = markRef.current;
    const word = wordRef.current;
    const button = buttonRef.current;
    gsap.set([mark, word, button], { autoAlpha: 0 });
    let reveal: gsap.core.Timeline | undefined;
    const off = markLanded.on(() => {
      if (prefersReducedMotion()) return void gsap.set([mark, word, button], { autoAlpha: 1 });
      reveal = gsap.timeline();
      reveal.to(mark, { autoAlpha: 1, duration: 0.35, ease: "none" }, 0);
      reveal.fromTo(
        word,
        { autoAlpha: 0, y: 14, filter: "blur(10px)", clipPath: "inset(0 100% 0 0)" },
        { autoAlpha: 1, y: 0, filter: "blur(0px)", clipPath: "inset(0 0% 0 0)", duration: 1.2, ease: "power3.out", clearProps: "filter,clipPath" },
        0.3,
      );
      reveal.fromTo(button, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: "power2.out", clearProps: "transform" }, 1.1);
    });
    // Never wait on a loading screen that didn't come (the opening shows as it is).
    const late = window.setTimeout(() => markLanded.land(), 12000);

    return () => {
      off();
      window.clearTimeout(late);
      reveal?.kill();
      gsap.ticker.remove(hold);
      video?.removeEventListener("canplaythrough", onClip);
      video?.removeEventListener("error", onClip);
      start?.removeAttribute("inert");
    };
  }, []);

  /** The opening goes; the start screen's words and box come in. */
  const finish = () => {
    document.getElementById("start")?.removeAttribute("inert");
    introStore.set("done");
    releaseScroll();
    setPhase("gone");
    gsap.fromTo(startUi(), { autoAlpha: 0 }, { autoAlpha: 1, duration: openingMedia.uiFadeSeconds, delay: 0.2, ease: "power1.inOut", clearProps: "opacity,visibility" });
  };

  /** The clip has ended on the start screen video's frames: that video carries on from the next. */
  const handOver = () => {
    const next = startVideo();
    if (!next) return finish();
    let done = false;
    const cut = () => {
      if (done) return;
      done = true;
      finish();
    };
    // Its first new frame on screen (or "playing" where frame callbacks don't exist).
    const onFrame = (next as Partial<HTMLVideoElement>).requestVideoFrameCallback;
    if (onFrame) onFrame.call(next, cut);
    else next.addEventListener("playing", cut, { once: true });
    // It sets off slowly from the building and gathers to its own pace.
    next.playbackRate = openingMedia.fromRate;
    if (openingMedia.fromRate < 1) gsap.to(next, { playbackRate: 1, duration: openingMedia.setOffSeconds, ease: "power2.in" });
    next.play().catch(cut);
    // Never wait long on a video that won't play.
    window.setTimeout(cut, 1500);
  };

  const begin = () => {
    if (phase !== "intro") return;
    setPhase("leaving");
    introStore.set("leaving");
    const video = videoRef.current;
    const mark = markRef.current;
    const slot = document.querySelector<HTMLElement>("[data-header-mark]");

    if (prefersReducedMotion() || !video || !mark || !slot) {
      gsap.to(rootRef.current, { autoAlpha: 0, duration: 0.5, ease: "power1.inOut", onComplete: finish });
      return;
    }

    // Carry the mark onto the header's: same centre, same height.
    const from = mark.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const tl = gsap.timeline();
    tl.to(buttonRef.current, { autoAlpha: 0, y: 14, duration: 0.45, ease: "power2.in" }, 0);
    tl.to(wordRef.current, { autoAlpha: 0, y: -10, filter: "blur(6px)", duration: 0.6, ease: "power2.in" }, 0.05);
    tl.to(
      mark,
      {
        x: to.left + to.width / 2 - (from.left + from.width / 2),
        y: to.top + to.height / 2 - (from.top + from.height / 2),
        scale: to.height / from.height,
        duration: 1.35,
        ease: "power3.inOut",
      },
      0.15,
    );
    // The header's mark takes over as this one arrives.
    tl.call(() => introStore.set("done"), undefined, 1.3);
    tl.to(mark, { autoAlpha: 0, duration: 0.25, ease: "none" }, 1.3);

    // Through the clouds at the clip's own speed; over its last moments it slows to rest on
    // the building, which holds a moment before the start video sets off (openingMedia).
    const settle = () => {
      const left = video.duration - video.currentTime;
      if (!Number.isFinite(left) || left > openingMedia.settleSeconds) return;
      const r = Math.max(0, left / openingMedia.settleSeconds);
      video.playbackRate = openingMedia.settleRate + (1 - openingMedia.settleRate) * r;
    };
    gsap.ticker.add(settle);
    const look = () => {
      gsap.ticker.remove(settle);
      window.setTimeout(handOver, openingMedia.lookSeconds * 1000);
    };
    video.addEventListener("ended", look, { once: true });
    video.play().catch(() => {
      gsap.ticker.remove(settle);
      handOver();
    });
  };

  if (phase === "gone") return null;
  return (
    <div ref={rootRef} data-home-opening className="fixed inset-0 z-30 text-snow">
      <video
        ref={videoRef}
        aria-hidden
        className="absolute inset-0 size-full object-cover"
        poster={openingMedia.poster}
        muted
        playsInline
        preload="auto"
      >
        {openingMedia.sources.map((s) => (
          <source key={s.src} src={s.src} type={s.type} media={s.media} />
        ))}
      </video>
      <div className="pointer-events-none absolute inset-0 [--mh:clamp(92px,15vh,150px)]">
        <div className="absolute top-[33vh] left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <div ref={markRef} data-opening-mark className="brand-shadow">
            <SandyMark className="block h-(--mh) w-auto" />
          </div>
          <div ref={wordRef} className="brand-shadow mt-[calc(var(--mh)*0.13)]">
            <SandyWordmark className="block w-[calc(var(--mh)*2)]" title="Sandy Labs" />
          </div>
        </div>
        <div className="absolute bottom-[max(10vh,4.5rem)] left-1/2 -translate-x-1/2">
          <button ref={buttonRef} type="button" onClick={begin} className="intro-start pointer-events-auto whitespace-nowrap">
            {copy.getStarted[lang]}
          </button>
        </div>
      </div>
    </div>
  );
}
