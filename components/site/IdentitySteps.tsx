"use client";

import {
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  CalendarDays,
  Crown,
  FileText,
  Globe,
  Images,
  Gem,
  House,
  Landmark,
  Leaf,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Palette,
  PenLine,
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
import { OwnWords } from "@/components/site/OwnWords";
import { wordy } from "@/lib/text/wordy";
import { StepNav } from "@/components/site/CreateFlow";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";
import { audiences, feelOther, feels, identityCopy as c, tasks } from "@/lib/site/identity";
import { goalCopy, needs, type NeedId } from "@/lib/site/goals";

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
  pen: PenLine,
  palette: Palette,
  globe: Globe,
  images: Images,
  megaphone: Megaphone,
  bot: Bot,
  mail: Mail,
  calendar: CalendarDays,
};

/** `wide`: the card takes the whole row (an odd "Other" at the end). */
type Option = { id: string; icon: string; label: Localized; note?: Localized; wide?: boolean };

/**
 * Cards to pick from (the start screen's identity questions, lib/site/identity.ts): each an
 * icon and a few words; the cards come in one after another, each icon plays its own small
 * motion as it arrives, on hover, and keeps playing while chosen (CSS: `.pick-in`, `.pick-ico`
 * with `data-ico`, `.pick-dot`; still with reduced motion). Several or one,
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
            className={`pick-in pick-card select-dark flex items-center gap-2.5 rounded-[1.1rem] border px-2.5 py-3 text-left transition-[color,background-color,border-color,transform] active:scale-[0.97] md:gap-2.5 md:px-4 md:py-4 ${o.wide ? "col-span-full md:py-3" : "md:flex-col md:items-start"} ${
              on ? "border-[#f2c18d] bg-[#f2c18d]/12" : "border-snow/18 bg-snow/[0.04] hover:border-snow/40"
            }`}
            style={{ "--i": i } as CSSProperties}
          >
            <span className={`pick-dot grid size-8 shrink-0 md:size-9 place-items-center rounded-full transition-colors ${on ? "bg-[#f2c18d] text-[#1a140c]" : "bg-snow/10 text-snow/85"}`}>
              <Icon aria-hidden data-ico={o.icon} className="pick-ico size-[18px]" strokeWidth={1.8} />
            </span>
            <span className="min-w-0 leading-tight hyphens-auto [overflow-wrap:break-word]">
              <span className="block text-[0.9rem] text-snow md:text-[0.95rem]">{o.label[lang]}</span>
              {o.note ? <span className="mt-0.5 block text-[0.8rem] text-snow/60">{o.note[lang]}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

type StepProps = { onBack: () => void; onNext: () => void };

export function AudienceStep({
  value,
  onChange,
  other,
  setOther,
  ...nav
}: StepProps & { value: string[]; onChange: (v: string[]) => void; other: string; setOther: (v: string) => void }) {
  const { lang } = useLang();
  const ready = value.length > 0 && (!value.includes("other") || wordy(other, 3));
  return (
    <div data-step="audience">
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{c.pickAny[lang]}</p>
      <PickCards name="audience" options={audiences} picked={value} multi onPick={onChange} cols="grid-cols-2 md:grid-cols-3" />
      <OwnWords
        id="audience-other"
        open={value.includes("other")}
        value={other}
        setValue={setOther}
        label={c.audienceOtherLabel}
        placeholder={c.audienceOtherPlaceholder}
        onEnter={() => ready && nav.onNext()}
      />
      <StepNav ready={ready} {...nav} />
    </div>
  );
}

const feelOptions: Option[] = [...feels, { ...feelOther, wide: true }];

export function FeelStep({
  value,
  onChange,
  other,
  setOther,
  ...nav
}: StepProps & { value: string | null; onChange: (v: string | null) => void; other: string; setOther: (v: string) => void }) {
  const { lang } = useLang();
  const ready = value !== null && (value !== "other" || wordy(other, 3));
  return (
    <div data-step="feel">
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{c.pickOne[lang]}</p>
      <PickCards name="feel" options={feelOptions} picked={value ? [value] : []} multi={false} onPick={(ids) => onChange(ids[0] ?? null)} cols="grid-cols-2 md:grid-cols-3" />
      <OwnWords
        id="feel-other"
        open={value === "other"}
        value={other}
        setValue={setOther}
        label={c.feelOtherLabel}
        placeholder={c.feelOtherPlaceholder}
        maxLength={40}
        onEnter={() => ready && nav.onNext()}
      />
      <StepNav ready={ready} {...nav} />
    </div>
  );
}

/** "Other" work: a bot built for it (lib/site/identity.ts `customBot`). */
const taskOptions: Option[] = [
  ...tasks.map((t) => ({ id: t.bot, icon: t.icon, label: t.label })),
  { id: "other", icon: "pen", label: c.taskOther, note: c.taskOtherNote, wide: true },
];

export function TasksStep({
  value,
  onChange,
  other,
  setOther,
  ...nav
}: StepProps & { value: string[]; onChange: (v: string[]) => void; other: string; setOther: (v: string) => void }) {
  const { lang } = useLang();
  const options = taskOptions;
  const ready = value.length > 0 && (!value.includes("other") || wordy(other, 3));
  return (
    <div data-step="tasks">
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{c.pickAny[lang]}</p>
      <PickCards name="tasks" options={options} picked={value} multi onPick={onChange} cols="grid-cols-2 md:grid-cols-4" />
      <OwnWords
        id="tasks-other"
        open={value.includes("other")}
        value={other}
        setValue={setOther}
        label={c.taskOtherLabel}
        placeholder={c.taskOtherPlaceholder}
        maxLength={200}
        onEnter={() => ready && nav.onNext()}
      />
      <StepNav ready={ready} {...nav} />
    </div>
  );
}

const needIcons: Record<NeedId, string> = { identity: "palette", website: "globe", social: "images", ads: "megaphone", automation: "bot", other: "pen" };
const needOptions: Option[] = needs.map((n) => ({ id: n.id, icon: needIcons[n.id], label: n.label, note: n.about }));

/**
 * "What does your brand need?" (lib/site/goals.ts): everything they want, picked at once;
 * "Other" opens a line for their own words. On once at least one is picked ("Other" written).
 */
export function NeedsStep({
  value,
  onChange,
  other,
  setOther,
  ...nav
}: StepProps & { value: NeedId[]; onChange: (v: NeedId[]) => void; other: string; setOther: (v: string) => void }) {
  const { lang } = useLang();
  const ready = value.some((n) => n !== "other") || (value.includes("other") && wordy(other, 3));
  return (
    <div data-step="need">
      <p className="mb-3 text-center text-[0.92rem] text-snow/75">{goalCopy.hint[lang]}</p>
      <PickCards name="need" options={needOptions} picked={value} multi onPick={(ids) => onChange(ids as NeedId[])} cols="grid-cols-2 md:grid-cols-3" />
      <OwnWords
        id="need-other"
        open={value.includes("other")}
        value={other}
        setValue={setOther}
        label={goalCopy.otherLabel}
        placeholder={goalCopy.otherPlaceholder}
        maxLength={160}
        onEnter={() => ready && nav.onNext()}
      />
      <StepNav ready={ready} {...nav} />
    </div>
  );
}
