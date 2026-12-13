"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, domMax, LazyMotion, m, MotionConfig } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandStep, SiteStep, StyleStep, TitleOutside } from "@/components/site/CreateFlow";
import { BrandReveal } from "@/components/site/BrandReveal";
import { WishesScreen } from "@/components/site/StartHooks";
import { AudienceStep, FeelStep, NeedsStep, TasksStep } from "@/components/site/IdentitySteps";
import { useLang } from "@/lib/i18n/lang";
import { briefMin, wordy } from "@/lib/text/wordy";
import { prefersReducedMotion } from "@/lib/scroll/engine";
import { createCopy, dreamVideo } from "@/lib/site/create";
import { hookCopy, loadHooks, saveHooks, type HookAnswers } from "@/lib/site/hooks";
import { automationOnly, choiceFor, needsFromGoal } from "@/lib/site/goals";
import { identityCopy } from "@/lib/site/identity";
import { botsHref } from "@/lib/site/nav";
import {
  emptyDraft,
  loadDraft,
  saveDraft,
  startCopy,
  startSteps,
  type StartDraft,
  type StartStep,
} from "@/lib/site/start";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * The home page's first screen (owner's brief, December 2026: the journey film is off the
 * page, its media kept for later): the yacht video plays on a loop behind, silent, at
 * 60 fps, and "Let's build your brand" happens in front of it. First "What matters for your brand?" (wish cards)
 * about what they want for their business, each with a small moving picture (StartHooks,
 * lib/site/hooks.ts), then the form; the questions call the brand by its name once it has
 * one. Each step's question
 * stands large over the video and its answers sit in the glass box below, where the
 * writing field used to be: 1. the brand and its industry, 2. what it needs, 3–4. the
 * website's kind and style (only with SandySites), 5. the brand in their own words, then BrandReveal: the brand
 * put together before their eyes, its website preview behind the percentage ("Lower my costs"
 * leads to the bots page instead, /bots). The steps are CreateFlow's own; the answers are its draft on this device
 * (lib/site/start.ts). Motion owns the title's and the box's change between steps.
 */
export function StartHero() {
  const { lang } = useLang();
  const [draft, setDraft] = useState<StartDraft>(emptyDraft);
  const [step, setStep] = useState<StartStep>("brand");
  const [ready, setReady] = useState(false);
  const [reduce, setReduce] = useState(false);
  /** "What matters for your brand?" before the form (lib/site/hooks.ts), until they go on. */
  const [wishing, setWishing] = useState(true);
  const [hookAnswers, setHookAnswers] = useState<HookAnswers>({});

  // The answers saved on this device, read once on the client.
  useEffect(() => {
    const d = loadDraft();
    const h = loadHooks();
    /* eslint-disable react-hooks/set-state-in-effect */
    // "I need a name" is gone: an older draft's wish for one no longer applies.
    // An older draft's single "need" answer becomes picks.
    const needs = d.needs ?? needsFromGoal(d.needGoal);
    setDraft({ ...d, brand: { ...d.brand, needsName: false }, needs, choice: d.needs || d.needGoal ? choiceFor(needs) : d.choice });
    setHookAnswers(h);
    // Every visit starts from the first screen again; earlier answers come back filled in.
    setWishing(true);
    setStep("brand");
    setReduce(prefersReducedMotion());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (ready) saveDraft(draft);
  }, [draft, ready]);

  // Only automation is the bots' work: at the end it leads to the bots page, not the brand's book.
  const router = useRouter();
  const picked = draft.needs ?? [];
  const toBots = ready && step === "summary" && automationOnly(picked);
  useEffect(() => {
    if (toBots) router.push(botsHref);
  }, [toBots, router]);

  const set = (patch: Partial<StartDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const order = startSteps(picked);
  const at = order.indexOf(step);
  const go = (delta: 1 | -1) => () => {
    const next = order[at + delta];
    if (!next) return;
    if (next === "summary") set({ finished: true });
    setStep(next);
  };
  const doneWishing = (answers: HookAnswers) => {
    setHookAnswers(answers);
    saveHooks(answers);
    setWishing(false);
  };

  // Once it has a name, the questions speak of the brand by its name.
  const named = draft.brand.name.trim();
  const titles: Record<StartStep, string> = named
    ? {
        brand: createCopy.title[lang],
        need: lang === "tr" ? `${named} için neye ihtiyacınız var?` : `What does ${named} need?`,
        audience: identityCopy.audienceTitleNamed[lang].replace("{name}", named),
        feel: identityCopy.feelTitleNamed[lang].replace("{name}", named),
        tasks: identityCopy.tasksTitle[lang],
        site: lang === "tr" ? `${named} nasıl bir web sitesiyle açılsın?` : `What kind of website should ${named} open with?`,
        style: lang === "tr" ? `${named} nasıl görünsün?` : `How should ${named} look?`,
        brief: lang === "tr" ? `Bize ${named} hakkında anlatın.` : `Tell us about ${named}.`,
        summary: lang === "tr" ? `${named}, birkaç satırda.` : `${named}, in a few lines.`,
      }
    : {
        brand: createCopy.title[lang],
        need: startCopy.needTitle[lang],
        audience: identityCopy.audienceTitle[lang],
        feel: identityCopy.feelTitle[lang],
        tasks: identityCopy.tasksTitle[lang],
        site: createCopy.siteTitle[lang],
        style: createCopy.styleTitle[lang],
        brief: createCopy.dreamTitle[lang],
        summary: startCopy.summaryTitle[lang],
      };
  const counted = order.length - 1;
  const hook = wishing;
  const screen = hook ? "wishes" : step;

  return (
    <section id="start" aria-labelledby="create-title" className="relative min-h-[100svh] overflow-hidden text-snow">
      {/* Silent, looping, 60 fps; a still of its first frame with reduced motion. */}
      <video
        aria-hidden
        data-start-video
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

      <LazyMotion features={domMax} strict>
        <MotionConfig reducedMotion="user">
          {ready && !hook && step === "summary" && !toBots ? (
            <div className="absolute inset-0 flex justify-center px-4 pt-24 pb-[max(2.5vh,0.75rem)]">
              <BrandReveal
                draft={draft}
                hookAnswers={hookAnswers}
                onEdit={() => {
                  set({ finished: false });
                  setStep("brand");
                }}
              />
            </div>
          ) : (
            <div className="relative flex min-h-[100svh] flex-col items-center justify-center gap-[clamp(0.9rem,2.6vh,2.5rem)] px-4 pt-20 pb-[max(3vh,0.75rem)] md:pt-24">
              <div className="w-[min(60rem,100%)] text-center">
                <p className="mb-3 h-5 text-[0.74rem] font-medium tracking-[0.16em] text-snow/75 uppercase">
                  {ready && !hook && step !== "summary" ? startCopy.progress[lang].replace("{n}", String(at + 1)).replace("{total}", String(counted)) : ""}
                </p>
                <AnimatePresence mode="wait" initial={false}>
                  {/* The mask reaches past the words, so it never cuts their soft shadow. */}
                  <div key={screen} className="-mx-[1.2em] -my-[0.6em] overflow-hidden px-[1.2em] pt-[0.6em] pb-[0.7em]">
                    <m.h1
                      id="create-title"
                      className="dream-lines font-serif text-[clamp(2.1rem,1.2rem+3.4vw,4.4rem)] leading-[1.05] text-balance"
                      initial={{ y: "105%", opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: "-35%", opacity: 0 }}
                      transition={{ duration: 0.75, ease }}
                    >
                      {hook ? hookCopy.title[lang] : titles[step]}
                    </m.h1>
                  </div>
                </AnimatePresence>
              </div>

              <m.div
                className="dream-box w-[min(48rem,100%)] overflow-hidden rounded-[1.75rem]"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 18 }}
                transition={{ duration: 0.7, ease, delay: 0.3 }}
              >
                {/* No scrolling inside the box (owner's brief): it grows to fit its step. */}
              <div className="start-box p-4 md:p-6">
                  <TitleOutside.Provider value={true}>
                    <AnimatePresence mode="wait" initial={false}>
                      <m.div
                        key={screen}
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        transition={{ duration: 0.35, ease }}
                      >
                        {!ready ? null : hook ? (
                          <WishesScreen initial={hookAnswers} onDone={doneWishing} />
                        ) : step === "brand" ? (
                          <BrandStep
                            brandName={draft.brand.name}
                            setBrandName={(name) => set({ brand: { ...draft.brand, name } })}
                            sector={draft.sector}
                            setSector={(id) => set(id !== draft.sector ? { sector: id, site: null, siteOwn: false } : { sector: id })}
                            other={draft.sectorOther}
                            setOther={(sectorOther) => set({ sectorOther })}
                            onNext={go(1)}
                          />
                        ) : step === "need" ? (
                          <NeedsStep
                            value={picked}
                            onChange={(needs) => set({ needs, choice: choiceFor(needs), needGoal: null })}
                            other={draft.needOther ?? ""}
                            setOther={(needOther) => set({ needOther })}
                            onBack={go(-1)}
                            onNext={go(1)}
                          />
                        ) : step === "audience" ? (
                          <AudienceStep value={draft.audience ?? []} onChange={(audience) => set({ audience })} other={draft.audienceOther ?? ""} setOther={(audienceOther) => set({ audienceOther })} onBack={go(-1)} onNext={go(1)} />
                        ) : step === "feel" ? (
                          <FeelStep value={draft.feel ?? null} onChange={(feel) => set({ feel })} other={draft.feelOther ?? ""} setOther={(feelOther) => set({ feelOther })} onBack={go(-1)} onNext={go(1)} />
                        ) : step === "tasks" ? (
                          <TasksStep value={draft.tasks ?? []} onChange={(tasks) => set({ tasks })} other={draft.tasksOther ?? ""} setOther={(tasksOther) => set({ tasksOther })} onBack={go(-1)} onNext={go(1)} />
                        ) : step === "site" ? (
                          <SiteStep
                            sector={draft.sector ?? "other"}
                            site={draft.site}
                            setSite={(site) => set({ site, siteOwn: false })}
                            own={{ on: !!draft.siteOwn, text: draft.siteOther ?? "", pick: () => set({ site: null, siteOwn: true }), setText: (siteOther) => set({ siteOther }) }}
                            onBack={go(-1)}
                            onNext={go(1)}
                          />
                        ) : step === "style" ? (
                          <StyleStep
                            style={draft.style}
                            setStyle={(style) => set({ style, styleOwn: false })}
                            own={{ on: !!draft.styleOwn, text: draft.styleOther ?? "", pick: () => set({ style: null, styleOwn: true }), setText: (styleOther) => set({ styleOther }) }}
                            onBack={go(-1)}
                            onNext={go(1)}
                          />
                        ) : step === "brief" ? (
                          <BriefField value={draft.brief} setValue={(brief) => set({ brief })} onBack={go(-1)} onNext={go(1)} />
                        ) : null}
                      </m.div>
                    </AnimatePresence>
                  </TitleOutside.Provider>
                </div>
              </m.div>
            </div>
          )}
        </MotionConfig>
      </LazyMotion>
    </section>
  );
}

/** "Tell us about your brand": the wide writing field, growing with what is written. */
function BriefField({ value, setValue, onBack, onNext }: { value: string; setValue: (v: string) => void; onBack: () => void; onNext: () => void }) {
  const { lang } = useLang();
  const t = createCopy;
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    field.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <div>
      <label className="sr-only" htmlFor="dream-field">
        {t.dreamLabel[lang]}
      </label>
      <textarea
        id="dream-field"
        ref={field}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t.dreamPlaceholder[lang]}
        rows={3}
        maxLength={4000}
        className="dream-field block w-full resize-none bg-transparent pt-1 pr-1 text-[1.02rem] leading-relaxed text-snow md:text-[1.08rem]"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="create-back flex items-center gap-1.5 rounded-full px-2 py-2 text-sm text-snow/85 transition-colors hover:text-snow">
          <ArrowLeft aria-hidden className="size-[17px]" strokeWidth={1.8} />
          {t.back[lang]}
        </button>
        {value.trim() && !wordy(value, briefMin) ? (
          <p data-brief-short className="text-[0.86rem] text-snow/75">
            {t.briefShort[lang]}
          </p>
        ) : null}
        {/* On to the summary: nothing is sent (no backend). */}
        <button
          type="button"
          disabled={!wordy(value, briefMin)}
          onClick={onNext}
          aria-label={t.continue[lang]}
          className="select-dark grid size-10 place-items-center rounded-full bg-snow text-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowRight aria-hidden className="size-[19px]" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
