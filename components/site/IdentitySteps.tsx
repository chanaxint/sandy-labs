"use client";

import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Crown,
  FileText,
  Gem,
  House,
  Landmark,
  Leaf,
  MapPin,
  MessageCircle,
  Receipt,
  Shield,
  Smile,
  Sparkles,
  Sun,
  Tag,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";
import { StepNav } from "@/components/site/CreateFlow";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";
import { audiences, feels, identityCopy as c, tasks } from "@/lib/site/identity";

const icons: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  home: House,
  briefcase: Briefcase,
  building: Building2,
  gem: Gem,
  map: MapPin,
  sun: Sun,
  shield: Shield,
  zap: Zap,
  leaf: Leaf,
  crown: Crown,
  smile: Smile,
  receipt: Receipt,
  wallet: Wallet,
  file: FileText,
  chart: BarChart3,
  message: MessageCircle,
  book: BookOpen,
  tag: Tag,
  landmark: Landmark,
};

type Option = { id: string; icon: string; label: Localized; note?: Localized };

/**
 * Cards to pick from (the start screen's identity questions, lib/site/identity.ts): each an
 * icon and a few words; the cards come in one after another and a chosen card's icon keeps
 * moving gently (CSS: `.pick-in`, `.pick-bob`, still with reduced motion). Several or one,
 * as `multi` says; "Continue" never waits on a choice.
 */
function PickCards({
  options,
  picked,
  multi,
  onPick,
  cols,
  name,
}: {
  options: readonly Option[];
  picked: string[];
  multi: boolean;
  onPick: (ids: string[]) => void;
  cols: string;
  name: string;
}) {
  const { lang } = useLang();
  const toggle = (id: string) => {
    if (multi) onPick(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
    else onPick(picked[0] === id ? [] : [id]);
  };
  return (
    <div role={multi ? "group" : "radiogroup"} className={`grid gap-2 ${cols}`}>
      {options.map((o, i) => {
        const on = picked.includes(o.id);
        const Icon = icons[o.icon] ?? Sparkles;
        return (
          <button
            key={o.id}
            type="button"
            role={multi ? "checkbox" : "radio"}
            aria-checked={on}
            data-pick={`${name}:${o.id}`}
            onClick={() => toggle(o.id)}
            className={`pick-in select-dark flex items-center gap-3 rounded-[1.1rem] border px-3 py-3 text-left transition-colors md:flex-col md:items-start md:gap-2.5 md:px-4 md:py-4 ${
              on ? "border-[#f2c18d] bg-[#f2c18d]/12" : "border-snow/18 bg-snow/[0.04] hover:border-snow/40"
            }`}
            style={{ "--i": i } as CSSProperties}
          >
            <span className={`grid size-9 shrink-0 place-items-center rounded-full transition-colors ${on ? "bg-[#f2c18d] text-[#1a140c]" : "bg-snow/10 text-snow/85"}`}>
              <Icon aria-hidden className={`size-[18px] ${on ? "pick-bob" : ""}`} strokeWidth={1.8} />
            </span>
            <span className="leading-tight">
              <span className="block text-[0.95rem] text-snow">{o.label[lang]}</span>
              {o.note ? <span className="mt-0.5 block text-[0.8rem] text-snow/60">{o.note[lang]}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

type StepProps = { onBack: () => void; onNext: () => void };

export function AudienceStep({ value, onChange, ...nav }: StepProps & { value: string[]; onChange: (v: string[]) => void }) {
  const { lang } = useLang();
  return (
    <div data-step="audience">
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{c.pickAny[lang]}</p>
      <PickCards name="audience" options={audiences} picked={value} multi onPick={onChange} cols="grid-cols-2 md:grid-cols-3" />
      <StepNav ready {...nav} />
    </div>
  );
}

export function FeelStep({ value, onChange, ...nav }: StepProps & { value: string | null; onChange: (v: string | null) => void }) {
  const { lang } = useLang();
  return (
    <div data-step="feel">
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{c.pickOne[lang]}</p>
      <PickCards name="feel" options={feels} picked={value ? [value] : []} multi={false} onPick={(ids) => onChange(ids[0] ?? null)} cols="grid-cols-2 md:grid-cols-3" />
      <StepNav ready {...nav} />
    </div>
  );
}

export function TasksStep({ value, onChange, ...nav }: StepProps & { value: string[]; onChange: (v: string[]) => void }) {
  const { lang } = useLang();
  const options = tasks.map((t) => ({ id: t.bot, icon: t.icon, label: t.label }));
  return (
    <div data-step="tasks">
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{c.pickAny[lang]}</p>
      <PickCards name="tasks" options={options} picked={value} multi onPick={onChange} cols="grid-cols-2 md:grid-cols-4" />
      <StepNav ready {...nav} />
    </div>
  );
}
