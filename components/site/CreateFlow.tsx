"use client";

import { ArrowLeft, ArrowRight, CircleCheck, PenLine } from "lucide-react";
import { AnimatePresence, domMax, LazyMotion, m, MotionConfig } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLang } from "@/lib/i18n/lang";
import { briefMin, wordy } from "@/lib/text/wordy";
import { filmStatus } from "@/lib/journey/film";
import { goToFrame } from "@/lib/journey/navigate";
import { MorningSky } from "@/components/site/MorningSky";
import { OwnWords } from "@/components/site/OwnWords";
import { StylePreview } from "@/components/site/StylePreview";
import { SmartLink } from "@/components/ui/SmartLink";
import { getService, type ServiceId } from "@/lib/ecosystem/services";
import { formatPrice } from "@/lib/ecosystem/plans";
import {
  createCopy,
  createStore,
  designStyles,
  dreamVideo,
  morningFrame,
  sectors,
  sitesFor,
  siteTypes,
  takeCreateEntry,
  type DesignStyle,
  type SiteType,
} from "@/lib/site/create";
import { holdScroll, releaseScroll } from "@/lib/site/intro";
import {
  bundles,
  chosenServices,
  clearDraft,
  loadDraft,
  planFor,
  saveDraft,
  singlePlans,
  startCopy,
  stepsFor,
  storageAvailable,
  type StartChoice,
  type StartDraft,
  type StartStep,
} from "@/lib/site/start";
import { gsap, prefersReducedMotion } from "@/lib/scroll/engine";
import { importedWorkspace, saveDraftToAccount } from "@/lib/account/draft";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Seconds the night takes to turn back into morning. */
const toMorning = 3.2;
/** Opened from before the night (the menu): the film cuts to the night first, here. */
const nightFrame = 5040;
const ease = [0.22, 1, 0.36, 1] as const;

/**
 * "Let's build your brand": the night turns back into morning and the steps open over the
 * morning sky (the brand, what it needs, and with SandySites the kind of website and the
 * design style: lib/site/start.ts `stepsFor`); for "Tell us about your brand" the card
 * gives way to a wide writing field over a video, then a summary closes in the card.
 * Nothing is sent (no backend): the answers are saved on this device. The film plays its dusk backwards by itself (the scroll position is
 * animated, scroll held), a warm dawn light rises from the horizon on the way, and the
 * story's lines and the shooting stars step aside (`create-mode`, app/globals.css).
 * There is no way back to the night from it: it stays until the menu takes the visitor
 * to a chapter of the film.
 * Once it is morning the sky drifts slowly to the right behind the steps (MorningSky).
 * GSAP owns the film run and the dawn light; Motion owns the card's and the steps' enter
 * and exit; CSS the sky's drift.
 */
export function CreateFlow() {
  const state = useSyncExternalStore(createStore.subscribe, createStore.get, () => "closed" as const);
  const dawn = useRef<HTMLDivElement>(null);
  /** Where focus goes back to when the menu leaves it (the call to action pressed). */
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    const reduce = prefersReducedMotion();
    if (state === "opening") {
      opener.current = document.activeElement as HTMLElement | null;
      html.classList.add("create-mode");
      holdScroll();
      gsap.killTweensOf(dawn.current);
      if (reduce) gsap.to(dawn.current, { opacity: 0.35, duration: 0.4 });
      else
        gsap
          .timeline()
          .to(dawn.current, { opacity: 0.8, duration: toMorning * 0.5, ease: "sine.inOut" })
          .to(dawn.current, { opacity: 0.35, duration: toMorning * 0.5, ease: "sine.inOut" });
      // From anywhere before the night (the menu), straight to the night first: the film
      // isn't wound through in a rush.
      if (filmStatus.target < nightFrame - 300) goToFrame(nightFrame);
      goToFrame(morningFrame, reduce ? undefined : toMorning, () => {
        if (createStore.get() === "opening") createStore.set("open");
      });
    } else if (state === "closed") {
      // Left through the menu (it jumps to a chapter): the story is back.
      gsap.killTweensOf(dawn.current);
      gsap.set(dawn.current, { opacity: 0 });
      if (html.classList.contains("create-mode")) {
        html.classList.remove("create-mode");
        releaseScroll();
        opener.current?.focus?.({ preventScroll: true });
        opener.current = null;
      }
    }
  }, [state]);

  return (
    <>
      {/* Once there, the morning sky drifts slowly to the right behind the steps. */}
      {state === "open" ? <MorningSky /> : null}
      {/* The morning's warm light rising from the horizon, over the film. */}
      <div ref={dawn} aria-hidden className="create-dawn pointer-events-none fixed inset-0 z-[15] opacity-0" />
      <LazyMotion features={domMax} strict>
        <MotionConfig reducedMotion="user">
          <AnimatePresence>{state === "open" ? <CreateSteps key="steps" /> : null}</AnimatePresence>
        </MotionConfig>
      </LazyMotion>
    </>
  );
}

/**
 * The card, and the step in it: the answers are kept while going back and forth, and saved
 * on this device as they change (lib/site/start.ts), so a visitor coming back finds them.
 */
function CreateSteps() {
  const { lang } = useLang();
  // Read once, as the steps open (client only: they open after the morning run).
  const [draft] = useState(loadDraft);
  const [brandName, setBrandName] = useState(draft.brand.name);
  /** "I need a name" is no longer offered (owner's brief, December 2026). */
  const needsName = false;
  const [sector, setSector] = useState<string | null>(draft.sector);
  /** The industry written in when none of the list fits ("other"). */
  const [other, setOther] = useState(draft.sectorOther);
  const [choice, setChoice] = useState<StartChoice | null>(draft.choice);
  const [site, setSite] = useState<SiteType | null>(draft.site);
  const [style, setStyle] = useState<DesignStyle | null>(draft.style);
  /** "Tell us about your brand", in the visitor's own words. */
  const [brief, setBrief] = useState(draft.brief);
  const [finished, setFinished] = useState(draft.finished);
  // From the journey's last question stop: straight to the writing field.
  const [step, setStep] = useState<StartStep>(() => (takeCreateEntry() === "brief" ? "brief" : draft.finished ? "summary" : "brand"));
  /** Whether this browser lets the answers be saved on this device. */
  const [saved] = useState(storageAvailable);

  // Saved as they change (nothing is sent: there is no backend).
  useEffect(() => {
    saveDraft({ brand: { name: brandName, needsName }, sector, sectorOther: other, choice, site, style, brief, finished });
  }, [brandName, needsName, sector, other, choice, site, style, brief, finished]);

  const order = stepsFor(choice);
  const at = order.indexOf(step);
  const go = (delta: 1 | -1) => () => {
    const next = order[at + delta];
    if (!next) return;
    if (next === "summary") setFinished(true);
    setStep(next);
  };
  const reset = () => {
    clearDraft();
    setBrandName("");
    setSector(null);
    setOther("");
    setChoice(null);
    setSite(null);
    setStyle(null);
    setBrief("");
    setFinished(false);
    setStep("brand");
  };

  // The steps before "brief" in the card; "brief" leaves it for a wide writing field over
  // a video; the summary comes back to the card.
  const counted = order.length - 1;
  return (
    <AnimatePresence mode="wait">
      {step !== "brief" ? (
        <div key="card" className="fixed inset-0 z-40 grid place-items-center px-4 pt-20 pb-6 md:pt-24">
          <m.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-title"
            data-lenis-prevent
            className="create-card max-h-full w-full max-w-[44rem] overflow-y-auto rounded-[1.75rem] p-5 text-snow md:p-9"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ duration: 0.6, ease }}
          >
            {step !== "summary" ? (
              <p className="mb-3 text-[0.74rem] font-medium tracking-[0.16em] text-snow/70 uppercase">
                {startCopy.progress[lang].replace("{n}", String(at + 1)).replace("{total}", String(counted))}
              </p>
            ) : null}
            {/* One step leaves to the side, the next comes in from the other. */}
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={step}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.35, ease }}
              >
                {step === "brand" ? (
                  <BrandStep
                    brandName={brandName}
                    setBrandName={setBrandName}
                    sector={sector}
                    setSector={(id) => {
                      if (id !== sector) setSite(null);
                      setSector(id);
                    }}
                    other={other}
                    setOther={setOther}
                    onNext={go(1)}
                  />
                ) : step === "need" ? (
                  <NeedStep choice={choice} setChoice={setChoice} onBack={go(-1)} onNext={go(1)} />
                ) : step === "site" ? (
                  <SiteStep sector={sector ?? "other"} site={site} setSite={setSite} onBack={go(-1)} onNext={go(1)} />
                ) : step === "style" ? (
                  <StyleStep style={style} setStyle={setStyle} onBack={go(-1)} onNext={go(1)} />
                ) : (
                  <SummaryStep
                    brandName={brandName}
                    needsName={needsName}
                    sector={sector}
                    other={other}
                    choice={choice}
                    site={site}
                    style={style}
                    brief={brief}
                    saved={saved}
                    onEdit={() => setStep("brand")}
                    onClear={reset}
                  />
                )}
              </m.div>
            </AnimatePresence>
          </m.div>
        </div>
      ) : (
        <DreamStep key="dream" dream={brief} setDream={setBrief} onBack={go(-1)} onNext={go(1)} />
      )}
    </AnimatePresence>
  );
}

/** A step's title: it slides up from behind its own edge (after the card, on the first). */
/**
 * Set by a host that shows the step's title itself, large over the video (the home's first
 * screen, components/site/StartHero.tsx): the step then leaves its own title out.
 */
export const TitleOutside = createContext(false);

function StepTitle({ children, delay }: { children: string; delay: number }) {
  if (useContext(TitleOutside)) return null;
  return (
    <h2 id="create-title" className="overflow-hidden pb-[0.08em] font-serif text-[1.9rem] leading-[1.08] md:text-[2.4rem]">
      <m.span className="block" initial={{ y: "105%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.85, ease, delay }}>
        {children}
      </m.span>
    </h2>
  );
}

/** Focus on the step's own first place (`data-autofocus`), or its chosen answer, or its first, as it comes in. */
function useStepFocus() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const own = box.current?.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)");
    if (own) return own.focus({ preventScroll: true });
    const radios = box.current?.querySelectorAll<HTMLInputElement>("input[type=radio]");
    const chosen = radios && [...radios].find((r) => r.checked);
    (chosen ?? radios?.[0])?.focus({ preventScroll: true });
  }, []);
  return box;
}

export const continueClass =
  "select-dark flex w-full items-center justify-center gap-2 rounded-full bg-snow py-3.5 font-medium text-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-40";

/** 1. The brand: its name and its industry. */
export function BrandStep({
  brandName,
  setBrandName,
  sector,
  setSector,
  other,
  setOther,
  onNext,
}: {
  brandName: string;
  setBrandName: (v: string) => void;
  sector: string | null;
  setSector: (id: string) => void;
  other: string;
  setOther: (v: string) => void;
  onNext: () => void;
}) {
  const { lang } = useLang();
  const box = useStepFocus();
  const otherField = useRef<HTMLInputElement>(null);
  /** "Other" was picked with a click or tap (not arrowed onto with the keyboard). */
  const pointed = useRef(false);

  // "Other" picked with a click or tap: straight into its field (arrowing through the
  // choices with the keyboard stays on them; Tab goes on to it).
  // (Once the click is over: the label's own click would take focus back to the choice.)
  useEffect(() => {
    const go = sector === "other" && pointed.current;
    pointed.current = false;
    if (!go) return;
    const later = gsap.delayedCall(0.01, () => otherField.current?.focus());
    return () => void later.kill();
  }, [sector]);

  const t = createCopy;
  const named = wordy(brandName, 2);
  const ready = named && sector !== null && (sector !== "other" || wordy(other, 3));
  return (
    <div ref={box}>
      <StepTitle delay={0.3}>{t.title[lang]}</StepTitle>

      <div className="mt-6">
        <label htmlFor="brand-name" className="mb-2.5 block text-[1.02rem] text-snow/90">
          {startCopy.brandLabel[lang]}
        </label>
        <div className="grid gap-2 md:gap-2.5">
          <input
            id="brand-name"
            data-autofocus
            type="text"
            name="brand-name"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder={startCopy.brandPlaceholder[lang]}
            maxLength={60}
            autoComplete="organization"
            className="min-h-[3.4rem] rounded-2xl border border-snow/30 bg-transparent px-4 text-[1rem] text-snow transition-[border-color,opacity] placeholder:text-snow/60 hover:border-snow/60 focus:border-snow focus:outline-none md:min-h-[3.6rem]"
          />
        </div>
      </div>

      <fieldset className="mt-6">
        <legend className="mb-4 text-[1.02rem] text-snow/90">{t.question[lang]}</legend>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-2.5">
          {sectors.map((s) => {
            const radio = (
              <input
                type="radio"
                name="sector"
                value={s.id}
                checked={sector === s.id}
                onChange={() => setSector(s.id)}
                className="peer sr-only"
              />
            );
            if (s.id !== "other")
              return (
                <label key={s.id} className="create-option">
                  {radio}
                  <span>{s.label[lang]}</span>
                  <CircleCheck aria-hidden className="size-[18px] shrink-0 opacity-0 transition-opacity peer-checked:opacity-100" strokeWidth={1.6} />
                </label>
              );
            // "Other": once chosen, a small field opens in the box's own free space to
            // write the industry in. The whole box picks it.
            return (
              <div
                key={s.id}
                className="create-option create-option-other"
                onPointerDown={(e) => {
                  pointed.current = true;
                  if (!(e.target as HTMLElement).closest("label, input")) setSector("other");
                }}
              >
                <label className="flex shrink-0 cursor-pointer items-center">
                  {radio}
                  <span>{s.label[lang]}</span>
                </label>
                {sector === "other" ? (
                  <input
                    ref={otherField}
                    type="text"
                    name="sector-other"
                    value={other}
                    onChange={(e) => setOther(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && ready && onNext()}
                    aria-label={t.otherLabel[lang]}
                    placeholder={t.otherPlaceholder[lang]}
                    maxLength={60}
                    autoComplete="off"
                    className="create-inline-input"
                  />
                ) : (
                  <span className="flex-1" />
                )}
                <CircleCheck
                  aria-hidden
                  className={`size-[18px] shrink-0 transition-opacity ${sector === "other" ? "opacity-100" : "opacity-0"}`}
                  strokeWidth={1.6}
                />
              </div>
            );
          })}
        </div>
      </fieldset>

      <button type="button" disabled={!ready} onClick={onNext} className={`${continueClass} mt-6`}>
        {t.continue[lang]}
        <ArrowRight aria-hidden className="size-[18px]" strokeWidth={1.8} />
      </button>
    </div>
  );
}

/** 2. What the brand needs: a bundle (the suggested one marked), or just one service. */
export function NeedStep({
  choice,
  setChoice,
  onBack,
  onNext,
}: {
  choice: StartChoice | null;
  setChoice: (c: StartChoice) => void;
  onBack?: () => void;
  onNext: () => void;
}) {
  const { lang } = useLang();
  const box = useStepFocus();
  const t = startCopy;
  /** Which list shows; a choice made in the other one stays until another is picked. */
  const [mode, setMode] = useState<StartChoice["kind"]>(choice?.kind ?? "bundle");
  const plans = mode === "bundle" ? bundles : singlePlans;
  return (
    <div ref={box}>
      <StepTitle delay={0.1}>{t.needTitle[lang]}</StepTitle>

      <div role="group" aria-label={t.needLegend[lang]} className="mt-5 inline-flex rounded-full border border-snow/30 p-1">
        {(["bundle", "single"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={mode === k}
            onClick={() => setMode(k)}
            className={`rounded-full px-4 py-2 text-[0.9rem] transition-colors ${mode === k ? "bg-snow font-medium text-ink" : "text-snow/85 hover:text-snow"}`}
          >
            {k === "bundle" ? t.modeBundle[lang] : t.modeSingle[lang]}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[0.88rem] text-snow/75">{mode === "bundle" ? t.bundleNote[lang] : t.singleNote[lang]}</p>

      <fieldset className="mt-4">
        <legend className="sr-only">{mode === "bundle" ? t.modeBundle[lang] : t.modeSingle[lang]}</legend>
        <div key={mode} className={`create-types grid gap-2 md:gap-2.5 ${mode === "single" ? "sm:grid-cols-2" : ""}`}>
          {plans.map((p) => {
            const checked = choice?.kind === mode && choice.id === p.id;
            return (
              <label key={p.id} className="create-option create-type">
                <input
                  type="radio"
                  name={`plan-${mode}`}
                  value={p.id}
                  checked={checked}
                  onChange={() => setChoice(mode === "bundle" ? { kind: "bundle", id: p.id } : { kind: "single", id: p.id as ServiceId })}
                  className="peer sr-only"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {p.name[lang]}
                    {p.featured ? (
                      <span className="rounded-full bg-snow/15 px-2 py-0.5 text-[0.7rem] font-medium tracking-wide text-snow/90">{t.suggested[lang]}</span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-[0.84rem] font-normal text-snow/80">{p.pitch[lang]}</span>
                  <span className="mt-1.5 block text-[0.8rem] font-normal text-snow/70">{p.outcomes.map((o) => o[lang]).join(" · ")}</span>
                  <span className="mt-1.5 block text-[0.76rem] font-normal tracking-wide text-snow/60">{formatPrice(p, lang)}</span>
                </span>
                <CircleCheck aria-hidden className="size-[18px] shrink-0 self-start opacity-0 transition-opacity peer-checked:opacity-100" strokeWidth={1.6} />
              </label>
            );
          })}
        </div>
      </fieldset>

      <StepNav onBack={onBack} onNext={onNext} ready={choice?.kind === mode} />
    </div>
  );
}

/** What kind of website (only with SandySites): the choices that fit the industry, best first. */
export function SiteStep({
  sector,
  site,
  setSite,
  own,
  onBack,
  onNext,
}: {
  sector: string;
  site: SiteType | null;
  setSite: (t: SiteType) => void;
  /** "Other", in their own words (the start screen only). */
  own?: OwnChoice;
  onBack?: () => void;
  onNext: () => void;
}) {
  const { lang } = useLang();
  const box = useStepFocus();
  const t = createCopy;
  const choices = sitesFor[sector] ?? sitesFor.other;
  const any = sector === "other";
  return (
    <div ref={box}>
      <StepTitle delay={0.1}>{t.siteTitle[lang]}</StepTitle>

      <fieldset className="mt-5">
        <legend className="sr-only">{t.siteTitle[lang]}</legend>
        <div className="create-types grid gap-2 sm:grid-cols-2 md:gap-2.5">
          {choices.map((c, i) => (
            <label key={c.type} className="create-option create-type">
              <input
                type="radio"
                name="site"
                value={c.type}
                checked={site === c.type}
                onChange={() => setSite(c.type)}
                className="peer sr-only"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {siteTypes[c.type].label[lang]}
                  {i === 0 && !any ? (
                    <span className="rounded-full bg-snow/15 px-2 py-0.5 text-[0.7rem] font-medium tracking-wide text-snow/90">
                      {t.recommended[lang]}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block text-[0.84rem] font-normal text-snow/75">{(c.about ?? siteTypes[c.type].about)[lang]}</span>
              </span>
              <CircleCheck aria-hidden className="size-[18px] shrink-0 self-start opacity-0 transition-opacity peer-checked:opacity-100" strokeWidth={1.6} />
            </label>
          ))}
          {own ? (
            <label className="create-option create-type" data-own="site">
              <input type="radio" name="site" value="other" checked={own.on} onChange={own.pick} className="peer sr-only" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <PenLine aria-hidden className="size-4 shrink-0" strokeWidth={1.8} />
                  {t.other[lang]}
                </span>
                <span className="mt-1 block text-[0.84rem] font-normal text-snow/75">{t.siteOtherAbout[lang]}</span>
              </span>
              <CircleCheck aria-hidden className="size-[18px] shrink-0 self-start opacity-0 transition-opacity peer-checked:opacity-100" strokeWidth={1.6} />
            </label>
          ) : null}
        </div>
      </fieldset>
      {own ? (
        <OwnWords id="site-other" open={own.on} value={own.text} setValue={own.setText} label={t.siteOtherLabel} placeholder={t.siteOtherPlaceholder} onEnter={() => (site !== null || wordy(own.text, 3)) && onNext()} />
      ) : null}

      <StepNav onBack={onBack} onNext={onNext} ready={site !== null || (!!own?.on && wordy(own.text, 3))} />
    </div>
  );
}

/** "Other" as a choice: picked or not, and their words for it. */
export type OwnChoice = { on: boolean; text: string; pick: () => void; setText: (v: string) => void };

/** Back and Continue at the foot of a later step. */
export function StepNav({ onBack, onNext, ready }: { onBack?: () => void; onNext?: () => void; ready: boolean }) {
  const { lang } = useLang();
  const t = createCopy;
  return (
    <div className="mt-6 flex items-center gap-2">
      {/* No way back from a question asked on its own in the journey (JourneyQuestions). */}
      {onBack ? (
        <button type="button" onClick={onBack} className="create-back flex items-center gap-1.5 rounded-full px-4 py-3.5 text-snow/85 transition-colors hover:text-snow">
          <ArrowLeft aria-hidden className="size-[18px]" strokeWidth={1.8} />
          {t.back[lang]}
        </button>
      ) : null}
      {/* Without onNext, not connected yet: the next steps (and any backend) don't exist in this project. */}
      <button type="button" disabled={!ready} onClick={onNext} className={continueClass}>
        {t.continue[lang]}
        <ArrowRight aria-hidden className="size-[18px]" strokeWidth={1.8} />
      </button>
    </div>
  );
}

/** The design style (only with SandySites): each shown as a small moving preview, named below it. */
export function StyleStep({
  style,
  setStyle,
  own,
  onBack,
  onNext,
}: {
  style: DesignStyle | null;
  setStyle: (s: DesignStyle) => void;
  /** "Other", in their own words (the start screen only). */
  own?: OwnChoice;
  onBack?: () => void;
  onNext: () => void;
}) {
  const { lang } = useLang();
  const box = useStepFocus();
  const t = createCopy;
  return (
    <div ref={box}>
      <StepTitle delay={0.1}>{t.styleTitle[lang]}</StepTitle>

      <fieldset className="mt-5">
        <legend className="sr-only">{t.styleTitle[lang]}</legend>
        <div className={`create-styles grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-2.5 ${own ? "" : "lg:grid-cols-5"}`}>
          {designStyles.map((d) => (
            <label key={d.id} className="create-option create-style">
              <input
                type="radio"
                name="style"
                value={d.id}
                checked={style === d.id}
                onChange={() => setStyle(d.id)}
                className="peer sr-only"
              />
              <StylePreview style={d.id} />
              <span className="flex items-center justify-between gap-2 px-1">
                <span>{d.label[lang]}</span>
                <CircleCheck
                  aria-hidden
                  className={`size-[17px] shrink-0 transition-opacity ${style === d.id ? "opacity-100" : "opacity-0"}`}
                  strokeWidth={1.6}
                />
              </span>
            </label>
          ))}
          {own ? (
            <label className="create-option create-style" data-own="style">
              <input type="radio" name="style" value="other" checked={own.on} onChange={own.pick} className="peer sr-only" />
              <span aria-hidden className="grid aspect-[16/10] w-full place-items-center rounded-[0.7rem] border border-dashed border-snow/35 bg-snow/[0.04]">
                <PenLine className="pick-ico size-6 text-snow/80" data-ico="pen" strokeWidth={1.6} />
              </span>
              <span className="flex items-center justify-between gap-2 px-1">
                <span>{t.other[lang]}</span>
                <CircleCheck aria-hidden className={`size-[17px] shrink-0 transition-opacity ${own.on ? "opacity-100" : "opacity-0"}`} strokeWidth={1.6} />
              </span>
            </label>
          ) : null}
        </div>
      </fieldset>
      {own ? (
        <OwnWords id="style-other" open={own.on} value={own.text} setValue={own.setText} label={t.styleOtherLabel} placeholder={t.styleOtherPlaceholder} onEnter={() => (style !== null || wordy(own.text, 3)) && onNext()} />
      ) : null}

      <StepNav onBack={onBack} onNext={onNext} ready={style !== null || (!!own?.on && wordy(own.text, 3))} />
    </div>
  );
}

/**
 * "Tell us about your brand", in the visitor's own words: out of the card, a wide writing
 * field (like a chat box) a little below the middle, over a silent video looping behind
 * it. It grows with the text; its button goes on to the summary (nothing is sent: there
 * is no backend; the words are saved on this device with the other answers).
 */
function DreamStep({
  dream,
  setDream,
  onBack,
  onNext,
}: {
  dream: string;
  setDream: (v: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { lang } = useLang();
  const t = createCopy;
  const field = useRef<HTMLTextAreaElement>(null);
  const reduce = prefersReducedMotion();

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
  }, []);

  // The field grows with what is written, up to a limit (then it scrolls inside).
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [dream]);

  return (
    <m.div
      className="fixed inset-0 z-40 text-snow"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, ease }}
    >
      {/* Silent, looping; a still of its first frame with reduced motion. */}
      <video
        aria-hidden
        className="absolute inset-0 size-full object-cover"
        poster={dreamVideo.poster}
        autoPlay={!reduce}
        muted
        loop
        playsInline
        preload="auto"
      >
        {dreamVideo.sources.map((s) => (
          <source key={s.src} src={s.src} type={s.type} media={s.media} />
        ))}
      </video>
      <div aria-hidden className="dream-shade absolute inset-0" />

      {/* The title, large in the middle; after a while other lines follow in its place. */}
      <h2 id="create-title" className="sr-only">
        {t.dreamTitle[lang]}
      </h2>
      <DreamLines lines={[t.dreamTitle, ...t.dreamLines].map((l) => l[lang])} />

      <div className="absolute inset-x-0 bottom-[max(17vh,1.25rem)] mx-auto w-[min(48rem,calc(100%-2rem))]">
        <m.div
          className="dream-box rounded-[1.75rem] p-3 pl-5 md:p-4 md:pl-6"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease, delay: 0.5 }}
        >
          <label className="sr-only" htmlFor="dream-field">
            {t.dreamLabel[lang]}
          </label>
          <textarea
            id="dream-field"
            ref={field}
            value={dream}
            onChange={(e) => setDream(e.target.value)}
            placeholder={t.dreamPlaceholder[lang]}
            rows={3}
            maxLength={4000}
            data-lenis-prevent
            className="dream-field block w-full resize-none bg-transparent pt-2 pr-1 text-[1.02rem] leading-relaxed text-snow md:text-[1.08rem]"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <button type="button" onClick={onBack} className="create-back flex items-center gap-1.5 rounded-full px-2 py-2 text-sm text-snow/85 transition-colors hover:text-snow">
              <ArrowLeft aria-hidden className="size-[17px]" strokeWidth={1.8} />
              {t.back[lang]}
            </button>
            {/* On to the summary: nothing is sent (no backend). */}
            <button
              type="button"
              disabled={!wordy(dream, briefMin)}
              onClick={onNext}
              aria-label={t.continue[lang]}
              className="select-dark grid size-10 place-items-center rounded-full bg-snow text-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowRight aria-hidden className="size-[19px]" strokeWidth={2} />
            </button>
          </div>
        </m.div>
      </div>
    </m.div>
  );
}

/**
 * The end: what they chose, back in the card. Nothing is submitted (there is no backend):
 * it says plainly that the answers are saved on this device and that accounts and
 * subscriptions open at launch.
 */
export function SummaryStep({
  brandName,
  needsName,
  sector,
  other,
  choice,
  site,
  style,
  brief,
  saved,
  goals,
  needLabel,
  onEdit,
  onClear,
}: {
  brandName: string;
  needsName: boolean;
  sector: string | null;
  other: string;
  choice: StartChoice | null;
  site: SiteType | null;
  style: DesignStyle | null;
  brief: string;
  saved: boolean;
  /** What they said they want, from the questions before the form (StartHero): label and items. */
  goals?: { label: string; items: string[] };
  /** What they need in plain words (the start screen's GoalStep), shown instead of the plan's name. */
  needLabel?: string;
  onEdit: () => void;
  onClear: () => void;
}) {
  const { lang } = useLang();
  const box = useStepFocus();
  const t = startCopy;
  const accountsConnected = isSupabaseConfigured();
  const plan = planFor(choice);
  const withSite = chosenServices(choice).includes("sites");
  const industry = sector === "other" ? other.trim() : sectors.find((s) => s.id === sector)?.label[lang];
  const included = plan?.kind === "bundle" ? plan.services.map((id) => getService(id)?.name).filter(Boolean).join(" · ") : "";
  const rows: [string, string | undefined][] = [
    ...(goals?.items.length ? ([[goals.label, goals.items.join(" · ")]] as [string, string][]) : []),
    [t.rowBrand[lang], needsName ? t.nameWanted[lang] : brandName.trim()],
    [t.rowIndustry[lang], industry],
    [t.rowNeed[lang], needLabel ?? (plan ? (included ? `${plan.name[lang]} (${included})` : plan.name[lang]) : undefined)],
    ...(withSite
      ? ([
          [t.rowSite[lang], site ? siteTypes[site].label[lang] : undefined],
          [t.rowStyle[lang], designStyles.find((d) => d.id === style)?.label[lang]],
        ] as [string, string | undefined][])
      : []),
    [t.rowBrief[lang], brief.trim()],
  ];
  return (
    <div ref={box}>
      <StepTitle delay={0.1}>{t.summaryTitle[lang]}</StepTitle>

      <dl className="mt-5 divide-y divide-snow/15 border-y border-snow/15">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <dt className="text-[0.8rem] tracking-wide text-snow/65">{k}</dt>
              <dd className="line-clamp-4 text-[0.95rem] break-words whitespace-pre-line text-snow">{v}</dd>
            </div>
          ))}
      </dl>
      {plan ? <p className="mt-3 text-[0.8rem] tracking-wide text-snow/60">{formatPrice(plan, lang)}</p> : null}

      <p className="mt-5 text-[0.92rem] leading-relaxed text-snow/85">
        {accountsConnected ? (saved ? t.savedNoteAccounts[lang] : t.unsavedNoteAccounts[lang]) : saved ? t.savedNote[lang] : t.unsavedNote[lang]}
      </p>

      <SaveToAccount
        draft={{ v: 1, savedAt: "", brand: { name: brandName, needsName }, sector, sectorOther: other, choice, site, style, brief, finished: true }}
      />

      <div className="mt-6 grid gap-2 sm:grid-cols-[auto_auto_1fr] sm:items-center">
        <button type="button" data-autofocus onClick={onEdit} className="create-back flex items-center justify-center gap-1.5 rounded-full px-4 py-3.5 text-snow/85 transition-colors hover:text-snow">
          <ArrowLeft aria-hidden className="size-[18px]" strokeWidth={1.8} />
          {t.edit[lang]}
        </button>
        <button type="button" onClick={onClear} className="create-back rounded-full px-4 py-3.5 text-snow/70 underline-offset-4 transition-colors hover:text-snow hover:underline">
          {t.clear[lang]}
        </button>
        <SmartLink href="/#ecosystem" className={`${continueClass} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-snow`}>
          {t.explore[lang]}
          <ArrowRight aria-hidden className="size-[18px]" strokeWidth={1.8} />
        </SmartLink>
      </div>
    </div>
  );
}

/**
 * "Save to my account" in the summary. While accounts aren't connected it says so (no
 * button that can't work). Once they are: signed in, the answers go to a new workspace
 * (POST /api/start-draft); signed out, a link to create an account that comes back to
 * the dashboard, which offers the import (the answers stay on this device meanwhile).
 */
export function SaveToAccount({ draft }: { draft: StartDraft }) {
  const { lang } = useLang();
  const t = startCopy.account;
  const connected = isSupabaseConfigured();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [savedTo, setSavedTo] = useState<string | null>(null);
  const already = savedTo ?? (typeof window === "undefined" ? null : importedWorkspace(draft));

  useEffect(() => {
    if (!connected) return;
    let live = true;
    fetch("/api/account/session", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ signedIn?: boolean }>)
      .then((b) => live && setSignedIn(Boolean(b.signedIn)))
      .catch(() => live && setSignedIn(false));
    return () => {
      live = false;
    };
  }, [connected]);

  const save = async () => {
    setBusy(true);
    setFailed(false);
    const r = await saveDraftToAccount({ ...draft, savedAt: new Date().toISOString() }, lang);
    setBusy(false);
    if (r.ok) setSavedTo(r.workspaceId);
    else setFailed(true);
  };

  const next = encodeURIComponent("/dashboard?import=1");
  const link = "rounded-full border border-snow/40 px-4 py-2.5 text-[0.9rem] text-snow transition-colors hover:border-snow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-snow";
  return (
    <section aria-labelledby="save-account-title" data-save-account={connected ? (signedIn ? "signed-in" : "signed-out") : "not-connected"} className="mt-5 rounded-2xl border border-snow/20 p-4">
      <h3 id="save-account-title" className="text-[0.74rem] font-medium tracking-[0.16em] text-snow/75 uppercase">
        {t.title[lang]}
      </h3>
      {!connected ? (
        <p className="mt-2 text-[0.9rem] leading-relaxed text-snow/80">{t.notConnected[lang]}</p>
      ) : already ? (
        <p className="mt-2 flex flex-wrap items-center gap-3 text-[0.9rem] text-snow/90">
          {t.saved[lang]}
          <a href={`/workspace/${already}`} className={link}>
            {t.open[lang]}
          </a>
        </p>
      ) : signedIn === null ? null : signedIn ? (
        <div className="mt-2 grid gap-3">
          <p className="text-[0.9rem] leading-relaxed text-snow/80">{t.signedIn[lang]}</p>
          {failed ? (
            <p role="alert" className="text-[0.88rem] text-snow">
              {t.failed[lang]}
            </p>
          ) : null}
          <button type="button" onClick={save} disabled={busy} className={`${link} justify-self-start disabled:opacity-50`}>
            {busy ? t.saving[lang] : t.save[lang]}
          </button>
        </div>
      ) : (
        <div className="mt-2 grid gap-3">
          <p className="text-[0.9rem] leading-relaxed text-snow/80">{t.signedOut[lang]}</p>
          <p className="flex flex-wrap gap-2">
            <a href={`/auth/sign-up?next=${next}`} className={link}>
              {t.signUp[lang]}
            </a>
            <a href={`/auth/sign-in?next=${next}`} className={`${link} border-transparent`}>
              {t.signIn[lang]}
            </a>
          </p>
        </div>
      )}
    </section>
  );
}

/** Seconds each line (the title first) stays before the next takes its place. */
const DREAM_HOLD = 7;

/**
 * The fourth step's words, large in the middle: the title first, then the other lines in
 * its place one after another, round again: each slides up from behind its own edge and
 * leaves going up as it fades. Visual only: the step's heading (for screen readers)
 * stays the title.
 */
function DreamLines({ lines }: { lines: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const next = gsap.delayedCall(DREAM_HOLD, () => setI((n) => (n + 1) % lines.length));
    return () => void next.kill();
  }, [i, lines.length]);
  return (
    <div aria-hidden className="dream-lines absolute inset-x-0 top-[40%] mx-auto w-[min(56rem,calc(100%-2rem))] -translate-y-1/2 text-center">
      <AnimatePresence mode="wait" initial={false}>
        {/* The mask reaches well past the words, so it never cuts their soft shadow. */}
        <div key={i} className="-mx-[1.2em] -my-[0.6em] overflow-hidden px-[1.2em] pt-[0.6em] pb-[0.7em]">
          <m.p
            className="font-serif text-[clamp(2.3rem,1.4rem+3.6vw,4.6rem)] leading-[1.05] text-balance"
            initial={{ y: "105%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "-35%", opacity: 0 }}
            transition={{ duration: 0.85, ease }}
          >
            {lines[i]}
          </m.p>
        </div>
      </AnimatePresence>
    </div>
  );
}
