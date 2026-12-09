"use client";

import { ArrowLeft, ArrowRight, CircleCheck, Globe, PenLine, PiggyBank, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n/lang";
import { createCopy } from "@/lib/site/create";
import { goalCopy, needGoals, type NeedGoal } from "@/lib/site/goals";

const icons = { preferred: Star, costs: PiggyBank, website: Globe, other: PenLine } as const;

/**
 * "What does your brand need?" in plain words (lib/site/goals.ts): four big answers to tap.
 * One of the first three moves on by itself; "Something else" opens a line to write in.
 */
export function GoalStep({
  goal,
  other,
  onPick,
  setOther,
  onBack,
  onNext,
}: {
  goal: NeedGoal | null;
  other: string;
  onPick: (g: NeedGoal) => void;
  setOther: (v: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const { lang } = useLang();
  const timer = useRef<number | null>(null);
  const otherField = useRef<HTMLInputElement>(null);
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);
  useEffect(() => {
    if (goal === "other") otherField.current?.focus({ preventScroll: true });
  }, [goal]);

  const pick = (g: NeedGoal) => {
    onPick(g);
    if (timer.current) window.clearTimeout(timer.current);
    // Let the tap show as chosen, then on (not for "Something else": it is written first).
    if (g !== "other") timer.current = window.setTimeout(onNext, 380);
  };
  const ready = goal !== null && (goal !== "other" || other.trim() !== "");

  return (
    <div>
      <fieldset>
        <legend className="sr-only">{createCopy.title[lang]}</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {needGoals.map((g, i) => {
            const Icon = icons[g.id];
            const checked = goal === g.id;
            return (
              <label key={g.id} data-goal={g.id} className="create-option create-type min-h-[6.5rem] items-start">
                <input
                  type="radio"
                  name="need-goal"
                  value={g.id}
                  checked={checked}
                  data-autofocus={i === 0 && !goal ? true : undefined}
                  onChange={() => onPick(g.id)}
                  onClick={() => pick(g.id)}
                  className="peer sr-only"
                />
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-[#f2c18d]" strokeWidth={1.7} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.02rem]">{g.label[lang]}</span>
                  <span className="mt-1 block text-[0.84rem] font-normal text-snow/75">{g.about[lang]}</span>
                </span>
                <CircleCheck aria-hidden className="size-[18px] shrink-0 opacity-0 transition-opacity peer-checked:opacity-100" strokeWidth={1.6} />
              </label>
            );
          })}
        </div>
      </fieldset>

      {goal === "other" ? (
        <div className="mt-4">
          <label htmlFor="need-other" className="mb-2 block text-[0.88rem] text-snow/80">
            {goalCopy.otherLabel[lang]}
          </label>
          <input
            id="need-other"
            ref={otherField}
            value={other}
            maxLength={160}
            onChange={(e) => setOther(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ready && onNext()}
            placeholder={goalCopy.otherPlaceholder[lang]}
            className="min-h-[3.4rem] w-full rounded-2xl border border-snow/30 bg-transparent px-4 text-[1rem] text-snow placeholder:text-snow/60 hover:border-snow/60 focus:border-snow focus:outline-none"
          />
        </div>
      ) : null}

      <div className="mt-6 flex items-center gap-2">
        <button type="button" onClick={onBack} className="create-back flex items-center gap-1.5 rounded-full px-4 py-3.5 text-snow/85 transition-colors hover:text-snow">
          <ArrowLeft aria-hidden className="size-[18px]" strokeWidth={1.8} />
          {createCopy.back[lang]}
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={onNext}
          className="select-dark flex flex-1 items-center justify-center gap-2 rounded-full bg-snow py-3.5 font-medium text-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
        >
          {goalCopy.continue[lang]}
          <ArrowRight aria-hidden className="size-[18px]" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
