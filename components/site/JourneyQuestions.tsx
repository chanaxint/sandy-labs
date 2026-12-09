"use client";

import { AnimatePresence, domMax, LazyMotion, m, MotionConfig } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BrandStep, NeedStep, SiteStep, StyleStep } from "@/components/site/CreateFlow";
import { useLang } from "@/lib/i18n/lang";
import { questionStore, type StopId } from "@/lib/journey/questions";
import { loadDraft, saveDraft, type StartDraft } from "@/lib/site/start";
import type { Localized } from "@/lib/i18n/types";

const ease = [0.22, 1, 0.36, 1] as const;

const copy = {
  skip: { en: "Skip for now", tr: "Şimdilik geç" },
  note: { en: "Saved on this device. You can change it at the end.", tr: "Bu cihazda saklanır. Sonda değiştirebilirsiniz." },
} satisfies Record<string, Localized>;

/**
 * A question of the start flow asked inside the journey (lib/journey/questions.ts): the
 * film holds behind a card with the step (the same steps as CreateFlow's), answered or
 * skipped, and the story goes on. The answers go into the start flow's draft on this
 * device, so the writing field and the summary at the end show them. Motion owns the
 * card's enter and exit; the film behind keeps its own state (held by questionStops.ts).
 */
export function JourneyQuestions() {
  const open = useSyncExternalStore(questionStore.subscribe, () => questionStore.get().open, () => null);
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>{open ? <QuestionCard key={open} stop={open} /> : null}</AnimatePresence>
      </MotionConfig>
    </LazyMotion>
  );
}

function QuestionCard({ stop }: { stop: StopId }) {
  const { lang } = useLang();
  const [draft, setDraft] = useState<StartDraft>(loadDraft);
  /** The website stop asks two things: the kind of site, then its style. */
  const [part, setPart] = useState<"site" | "style">("site");

  // Saved as it changes, with the rest of the start flow's answers.
  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  const set = (patch: Partial<StartDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const close = () => questionStore.close(stop);

  // Escape skips, like the button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && questionStore.close(stop);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stop]);

  return (
    <>
      {/* The film stays, a little darker around the card. */}
      <m.div
        aria-hidden
        className="journey-question-shade pointer-events-none fixed inset-0 z-[35]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.6 }}
      />
      <div className="fixed inset-0 z-40 grid place-items-center px-4 pt-20 pb-6 md:pt-24">
        <m.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-title"
          data-lenis-prevent
          data-journey-question={stop}
          className="create-card max-h-full w-full max-w-[44rem] overflow-y-auto rounded-[1.75rem] p-5 text-snow md:p-9"
          initial={{ opacity: 0, y: 34, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -22, scale: 0.98 }}
          transition={{ duration: 0.6, ease }}
        >
          <div className="mb-3 flex items-center justify-between gap-4">
            <p className="text-[0.82rem] text-snow/70">{copy.note[lang]}</p>
            <button
              type="button"
              onClick={close}
              className="shrink-0 rounded-full px-3 py-1.5 text-[0.9rem] text-snow/85 underline-offset-4 transition-colors hover:text-snow hover:underline"
            >
              {copy.skip[lang]}
            </button>
          </div>
          {stop === "brand" ? (
            <BrandStep
              brandName={draft.brand.name}
              setBrandName={(name) => set({ brand: { ...draft.brand, name } })}
              needsName={draft.brand.needsName}
              setNeedsName={(needsName) => set({ brand: { ...draft.brand, needsName } })}
              sector={draft.sector}
              setSector={(id) => set(id !== draft.sector ? { sector: id, site: null } : { sector: id })}
              other={draft.sectorOther}
              setOther={(sectorOther) => set({ sectorOther })}
              onNext={close}
            />
          ) : stop === "need" ? (
            <NeedStep choice={draft.choice} setChoice={(choice) => set({ choice })} onNext={close} />
          ) : stop === "site" ? (
            <AnimatePresence mode="wait" initial={false}>
              <m.div key={part} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.35, ease }}>
                {part === "site" ? (
                  <SiteStep sector={draft.sector ?? "other"} site={draft.site} setSite={(site) => set({ site })} onNext={() => setPart("style")} />
                ) : (
                  <StyleStep style={draft.style} setStyle={(style) => set({ style })} onBack={() => setPart("site")} onNext={close} />
                )}
              </m.div>
            </AnimatePresence>
          ) : null}
        </m.div>
      </div>
    </>
  );
}
