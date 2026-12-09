"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, domMax, LazyMotion, m, MotionConfig } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BrandStep, SiteStep, StyleStep, SummaryStep, TitleOutside } from "@/components/site/CreateFlow";
import { GoalStep } from "@/components/site/GoalStep";
import { NameStep } from "@/components/site/NameStep";
import { HookScreen } from "@/components/site/StartHooks";
import { BrandForming, BrandPill } from "@/components/site/BrandForming";
import { useLang } from "@/lib/i18n/lang";
import { prefersReducedMotion } from "@/lib/scroll/engine";
import { createCopy, dreamVideo, sectors } from "@/lib/site/create";
import { clearHooks, goalsOf, hookCopy, hooks, loadHooks, saveHooks, type HookAnswers } from "@/lib/site/hooks";
import { goalLabel, needGoals } from "@/lib/site/goals";
import { nameCopy } from "@/lib/site/names";
import {
  clearDraft,
  emptyDraft,
  loadDraft,
  saveDraft,
  startCopy,
  stepsFor,
  storageAvailable,
  type StartDraft,
  type StartStep,
} from "@/lib/site/start";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * The home page's first screen (owner's brief, December 2026: the journey film is off the
 * page, its media kept for later): the yacht video plays on a loop behind, silent, at
 * 60 fps, and "Let's build your brand" happens in front of it. First a few yes/no questions
 * about what they want for their business, each with a small moving picture (StartHooks,
 * lib/site/hooks.ts), then the form. All along, the brand being built from their answers
 * shows beside it (BrandForming: its mark, name and every answer as a line of it), and the
 * questions call the brand by its name once it has one. Each step's question
 * stands large over the video and its answers sit in the glass box below, where the
 * writing field used to be: 1. the brand and its industry, 2. what it needs, 3–4. the
 * website's kind and style (only with SandySites), 5. the brand in their own words, 6. for
 * "I need a name", names found from those answers (NameStep), then the summary. The steps are CreateFlow's own; the answers are its draft on this device
 * (lib/site/start.ts). Motion owns the title's and the box's change between steps.
 */
export function StartHero() {
  const { lang } = useLang();
  const [draft, setDraft] = useState<StartDraft>(emptyDraft);
  const [step, setStep] = useState<StartStep>("brand");
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(true);
  const [reduce, setReduce] = useState(false);
  /** The questions before the form (lib/site/hooks.ts): which one is asked, or null once in the form. */
  const [hookAt, setHookAt] = useState<number | null>(0);
  const [hookAnswers, setHookAnswers] = useState<HookAnswers>({});

  // The answers saved on this device, read once on the client.
  useEffect(() => {
    const d = loadDraft();
    const h = loadHooks();
    /* eslint-disable react-hooks/set-state-in-effect */
    setDraft(d);
    setHookAnswers(h);
    // Every visit starts from the first question again; earlier answers come back filled in.
    setHookAt(0);
    setStep("brand");
    setSaved(storageAvailable());
    setReduce(prefersReducedMotion());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (ready) saveDraft(draft);
  }, [draft, ready]);

  const set = (patch: Partial<StartDraft>) => setDraft((d) => ({ ...d, ...patch }));
  /** The latest answers, for a move made a moment after a tap (GoalStep). */
  const latest = useRef(draft);
  useEffect(() => {
    latest.current = draft;
  });
  /** On from "need" by the answers as they are now (a website adds its two steps). */
  const afterNeed = () => {
    const d = latest.current;
    const o = stepsFor(d.choice, d.brand.needsName || wantedName);
    setStep(o[o.indexOf("need") + 1]);
  };
  // "I need a name": a name is found from all the answers, after the brief.
  const [wantedName, setWantedName] = useState(false);
  const order = stepsFor(draft.choice, draft.brand.needsName || wantedName);
  const at = order.indexOf(step);
  const go = (delta: 1 | -1) => () => {
    const next = order[at + delta];
    if (!next) return;
    if (next === "summary") set({ finished: true });
    setStep(next);
  };
  const answerHook = (yes: boolean) => {
    if (hookAt === null) return;
    const next = { ...hookAnswers, [hooks[hookAt].id]: yes };
    setHookAnswers(next);
    saveHooks(next);
    setHookAt(hookAt + 1 < hooks.length ? hookAt + 1 : null);
  };
  const reset = () => {
    setWantedName(false);
    clearHooks();
    setHookAnswers({});
    setHookAt(0);
    clearDraft();
    setDraft(emptyDraft());
    setStep("brand");
  };

  // Once it has a name, the questions speak of the brand by its name.
  const named = draft.brand.name.trim();
  const titles: Record<StartStep, string> = named
    ? {
        brand: createCopy.title[lang],
        need: lang === "tr" ? `${named} için neye ihtiyacınız var?` : `What does ${named} need?`,
        site: lang === "tr" ? `${named} nasıl bir web sitesiyle açılsın?` : `What kind of website should ${named} open with?`,
        style: lang === "tr" ? `${named} nasıl görünsün?` : `How should ${named} look?`,
        brief: lang === "tr" ? `Bize ${named} hakkında anlatın.` : `Tell us about ${named}.`,
        name: nameCopy.title[lang],
        summary: lang === "tr" ? `${named}, birkaç satırda.` : `${named}, in a few lines.`,
      }
    : {
        brand: createCopy.title[lang],
        need: startCopy.needTitle[lang],
        site: createCopy.siteTitle[lang],
        style: createCopy.styleTitle[lang],
        brief: createCopy.dreamTitle[lang],
        name: nameCopy.title[lang],
        summary: startCopy.summaryTitle[lang],
      };
  const counted = order.length - 1;
  const hook = hookAt !== null ? hooks[hookAt] : null;
  const screen = hook ? `hook-${hook.id}` : step;

  return (
    <section id="start" aria-labelledby="create-title" className="relative h-[100svh] min-h-[40rem] overflow-hidden text-snow">
      {/* Silent, looping, 60 fps; a still of its first frame with reduced motion. */}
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

      <LazyMotion features={domMax} strict>
        <MotionConfig reducedMotion="user">
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[clamp(1.25rem,3.5vh,2.5rem)] px-4 pt-24 pb-[max(4vh,1rem)]">
            <div className="w-[min(60rem,100%)] text-center">
              {ready ? <BrandPill draft={draft} hookAnswers={hookAnswers} /> : null}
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
                    {hook ? hook.question[lang] : titles[step]}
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
              <div data-lenis-prevent className="start-box-scroll max-h-[min(64svh,40rem)] overflow-y-auto p-4 md:p-6">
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
                        <HookScreen id={hook.id} onAnswer={answerHook} />
                      ) : step === "brand" ? (
                        <BrandStep
                          brandName={draft.brand.name}
                          setBrandName={(name) => set({ brand: { ...draft.brand, name } })}
                          needsName={draft.brand.needsName}
                          setNeedsName={(needsName) => set({ brand: { ...draft.brand, needsName } })}
                          sector={draft.sector}
                          setSector={(id) => set(id !== draft.sector ? { sector: id, site: null } : { sector: id })}
                          other={draft.sectorOther}
                          setOther={(sectorOther) => set({ sectorOther })}
                          onNext={go(1)}
                        />
                      ) : step === "need" ? (
                        <GoalStep
                          goal={draft.needGoal ?? null}
                          other={draft.needOther ?? ""}
                          onPick={(g) => set({ needGoal: g, choice: needGoals.find((x) => x.id === g)?.choice ?? null })}
                          setOther={(needOther) => set({ needOther })}
                          onBack={go(-1)}
                          onNext={afterNeed}
                        />
                      ) : step === "site" ? (
                        <SiteStep sector={draft.sector ?? "other"} site={draft.site} setSite={(site) => set({ site })} onBack={go(-1)} onNext={go(1)} />
                      ) : step === "style" ? (
                        <StyleStep style={draft.style} setStyle={(style) => set({ style })} onBack={go(-1)} onNext={go(1)} />
                      ) : step === "brief" ? (
                        <BriefField value={draft.brief} setValue={(brief) => set({ brief })} onBack={go(-1)} onNext={go(1)} />
                      ) : step === "name" ? (
                        <NameStep
                          industry={draft.sector === "other" ? draft.sectorOther : (sectors.find((x) => x.id === draft.sector)?.label[lang] ?? "")}
                          brief={draft.brief}
                          onChoose={(name) => {
                            // Kept: the name is theirs now; the step stays in the order for going back.
                            setWantedName(true);
                            set({ brand: { name, needsName: false }, finished: true });
                            setStep("summary");
                          }}
                          onSkip={go(1)}
                          onBack={go(-1)}
                        />
                      ) : (
                        <SummaryStep
                          brandName={draft.brand.name}
                          needsName={draft.brand.needsName}
                          sector={draft.sector}
                          other={draft.sectorOther}
                          choice={draft.choice}
                          site={draft.site}
                          style={draft.style}
                          brief={draft.brief}
                          saved={saved}
                          goals={{ label: hookCopy.goalsRow[lang], items: goalsOf(hookAnswers, lang) }}
                          needLabel={goalLabel(draft.needGoal, draft.needOther ?? "", lang)}
                          onEdit={() => {
                            set({ finished: false });
                            setStep("brand");
                          }}
                          onClear={reset}
                        />
                      )}
                    </m.div>
                  </AnimatePresence>
                </TitleOutside.Provider>
              </div>
            </m.div>
          </div>
          {/* The brand being built from the answers, beside the form on wide screens. */}
          {ready ? <BrandForming draft={draft} hookAnswers={hookAnswers} /> : null}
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
        {/* On to the summary: nothing is sent (no backend). */}
        <button
          type="button"
          disabled={value.trim() === ""}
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
