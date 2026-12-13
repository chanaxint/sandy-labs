"use client";

import { useEffect, useRef, useState } from "react";
import { SandyMark, SandyWordmark } from "@/components/brand/SandyLogo";
import { IntroClouds } from "@/components/site/IntroClouds";
import { useLang } from "@/lib/i18n/lang";
import { copy } from "@/lib/site/copy";
import { holdScroll, introStore, releaseScroll } from "@/lib/site/intro";
import { openingMedia, openingStatus } from "@/lib/site/opening";
import { getLenis, gsap, prefersReducedMotion } from "@/lib/scroll/engine";

/**
 * The home page's opening (owner's brief, December 2026): after the loading screen, the full
 * logo over the clouds (the journey film's first frame, the clouds drifting slowly left:
 * IntroClouds, which fade into the clip's own once started) and the start button. Starting fades the wordmark and the button, carries the
 * mark up to its place in the header, and the camera goes down into the clouds (a 2.4 s clip,
 * lib/site/opening.ts); as the cloud fills the screen it opens onto the start screen
 * (StartHero) underneath, which stays inert until then. Every load of the page starts with
 * it; a link to a place on the page (a hash) skips it. Reduced motion: a plain fade.
 */
const noop = () => {};

export function HomeOpening() {
  const { lang } = useLang();
  const [phase, setPhase] = useState<"intro" | "leaving" | "gone">("intro");
  const cloudsRef = useRef<HTMLDivElement>(null);
  const filmRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // On arrival: the start screen waits behind, the scroll is held, the header's mark hidden.
  useEffect(() => {
    if (location.hash) {
      openingStatus.ready = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL once on mount
      setPhase("gone");
      return;
    }
    const start = document.getElementById("start");
    start?.setAttribute("inert", "");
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

    return () => {
      gsap.ticker.remove(hold);
      video?.removeEventListener("canplaythrough", onClip);
      video?.removeEventListener("error", onClip);
      start?.removeAttribute("inert");
    };
  }, []);

  const finish = () => {
    document.getElementById("start")?.removeAttribute("inert");
    introStore.set("done");
    releaseScroll();
    setPhase("gone");
  };

  const begin = () => {
    if (phase !== "intro") return;
    setPhase("leaving");
    introStore.set("leaving");
    const film = filmRef.current;
    const video = videoRef.current;
    const mark = markRef.current;
    const slot = document.querySelector<HTMLElement>("[data-header-mark]");
    const openUp = () => gsap.to(film, { autoAlpha: 0, duration: openingMedia.fadeSeconds, ease: "power1.inOut", onComplete: finish });

    if (prefersReducedMotion() || !video || !mark || !slot) {
      gsap.to(logoRef.current, { autoAlpha: 0, duration: 0.5, ease: "power1.inOut" });
      openUp();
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

    // The camera goes down (the drifting clouds give way to the clip's own); once the cloud
    // fills the screen, the start screen shows through.
    gsap.to(cloudsRef.current, { autoAlpha: 0, duration: 0.8, ease: "power1.inOut", delay: 0.1 });
    let opened = false;
    const watch = () => {
      if (opened || video.currentTime < openingMedia.fadeAt) return;
      opened = true;
      gsap.ticker.remove(watch);
      openUp();
    };
    gsap.ticker.add(watch);
    video.play().catch(() => {
      gsap.ticker.remove(watch);
      if (!opened) openUp();
    });
  };

  if (phase === "gone") return null;
  return (
    <div data-home-opening className="fixed inset-0 z-30 text-snow">
      <div ref={filmRef} aria-hidden className="absolute inset-0">
        <video
          ref={videoRef}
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
        <div ref={cloudsRef}>
          <IntroClouds leaving={false} onGone={noop} />
        </div>
      </div>
      <div ref={logoRef} className="pointer-events-none absolute inset-0 z-30 [--mh:clamp(92px,15vh,150px)]">
        <div className="absolute top-[33vh] left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <div ref={markRef} className="brand-shadow">
            <SandyMark className="block h-(--mh) w-auto" />
          </div>
          <div ref={wordRef} className="brand-shadow mt-[calc(var(--mh)*0.13)]">
            <SandyWordmark className="block w-[calc(var(--mh)*2)]" title="Sandy Labs" />
          </div>
        </div>
        <div className="absolute bottom-[max(10vh,4.5rem)] left-1/2 -translate-x-1/2">
          <button ref={buttonRef} type="button" onClick={begin} className="intro-start pointer-events-auto whitespace-nowrap">
            {copy.start[lang]}
          </button>
        </div>
      </div>
    </div>
  );
}
