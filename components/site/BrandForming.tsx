"use client";

import { Check } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";
import { designStyles, sectors, siteTypes } from "@/lib/site/create";
import { goalLabel } from "@/lib/site/goals";
import { goalsOf, type HookAnswers } from "@/lib/site/hooks";
import { chosenServices, planFor, type StartDraft } from "@/lib/site/start";

const ease = [0.22, 1, 0.36, 1] as const;
const sun = "#f2c18d";

/** Each style's colour on the forming brand's mark. */
const styleColour: Record<string, [string, string]> = {
  minimal: ["#efe4cf", "#b8a27c"],
  modern: ["#8fa2ff", "#3b4bd6"],
  "3d": ["#a58bff", "#4a2fb8"],
  cinematic: [sun, "#c0703a"],
  playful: ["#ffb3c7", "#ff6f91"],
};

const copy = {
  forming: { en: "Your brand is taking shape", tr: "Markanız şekilleniyor" },
  ready: { en: "ready", tr: "hazır" },
  unnamed: { en: "Your brand", tr: "Markanız" },
  findingName: { en: "Name: we'll find it together", tr: "İsmi birlikte bulacağız" },
  goals: { en: "Wants", tr: "İstekler" },
  industry: { en: "Industry", tr: "Sektör" },
  need: { en: "Needs", tr: "İhtiyaç" },
  site: { en: "Website", tr: "Web sitesi" },
  style: { en: "Look", tr: "Görünüm" },
  story: { en: "Story", tr: "Hikâye" },
} satisfies Record<string, Localized>;

/** What the visitor has given so far, as the brand's facets (in order) and how far along it is. */
export function brandFacets(draft: StartDraft, hookAnswers: HookAnswers, lang: "en" | "tr") {
  const goals = goalsOf(hookAnswers, lang);
  const plan = planFor(draft.choice);
  const withSite = chosenServices(draft.choice).includes("sites");
  const industry = draft.sector === "other" ? draft.sectorOther.trim() : sectors.find((s) => s.id === draft.sector)?.label[lang];
  const style = designStyles.find((d) => d.id === draft.style);
  const facets: { id: string; label: string; value: string; swatch?: [string, string] }[] = [];
  if (goals.length) facets.push({ id: "goals", label: copy.goals[lang], value: goals.join(" · ") });
  if (industry) facets.push({ id: "industry", label: copy.industry[lang], value: industry });
  const need = goalLabel(draft.needGoal, draft.needOther ?? "", lang) ?? plan?.name[lang];
  if (need) facets.push({ id: "need", label: copy.need[lang], value: need });
  if (withSite && draft.site) facets.push({ id: "site", label: copy.site[lang], value: siteTypes[draft.site].label[lang] });
  if (withSite && style) facets.push({ id: "style", label: copy.style[lang], value: style.label[lang], swatch: styleColour[style.id] });
  const story = draft.brief.trim();
  if (story) facets.push({ id: "story", label: copy.story[lang], value: `“${story.length > 70 ? `${story.slice(0, 68).trimEnd()}…` : story}”` });

  // How complete the brand is: its name (or the wish for one), industry, team, the website's
  // two answers when there is one, and its story.
  const parts = [draft.brand.name.trim() || draft.brand.needsName, !!industry, !!need, ...(withSite ? [!!draft.site, !!draft.style] : []), !!story];
  const percent = Math.round((parts.filter(Boolean).length / parts.length) * 100);
  return { facets, percent, name: draft.brand.name.trim(), needsName: draft.brand.needsName, colours: style ? styleColour[style.id] : ([sun, "#c0703a"] as [string, string]) };
}

function Mark({ name, colours, size }: { name: string; colours: [string, string]; size: number }) {
  return (
    <m.span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full font-serif text-ink"
      style={{ width: size, height: size, fontSize: size * 0.46, background: `linear-gradient(140deg, ${colours[0]}, ${colours[1]})` }}
      key={`${name.charAt(0)}-${colours[0]}`}
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.5, ease }}
    >
      {(name || "✦").charAt(0).toLocaleUpperCase("tr")}
    </m.span>
  );
}

function Ring({ percent, size }: { percent: number; size: number }) {
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <m.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={sun}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={false}
        animate={{ strokeDashoffset: c * (1 - percent / 100) }}
        transition={{ duration: 0.9, ease }}
      />
    </svg>
  );
}

/**
 * The brand being built, beside the form (StartHero): its mark, its name (or the wish for
 * one), and every answer arriving as a line of it, with how far along it is. On wide
 * screens a card at the lower left; narrower, a small line over the question (BrandPill).
 * Nothing new is said in it: it shows their own answers back as their brand.
 */
export function BrandForming({ draft, hookAnswers }: { draft: StartDraft; hookAnswers: HookAnswers }) {
  const { lang } = useLang();
  const b = brandFacets(draft, hookAnswers, lang);
  if (!b.facets.length && !b.name && !b.needsName) return null;
  return (
    <m.aside
      aria-label={copy.forming[lang]}
      data-brand-forming
      className="dream-box absolute bottom-8 left-8 z-10 hidden w-[17.5rem] rounded-[1.5rem] p-5 text-snow min-[1400px]:block"
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.7, ease }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.72rem] tracking-[0.14em] text-snow/70 uppercase">{copy.forming[lang]}</p>
        {b.percent > 0 ? (
          <span className="relative grid place-items-center">
            <Ring percent={b.percent} size={36} />
            <span className="absolute text-[0.62rem] tabular-nums">{b.percent}%</span>
          </span>
        ) : null}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Mark name={b.name} colours={b.colours} size={46} />
        <AnimatePresence mode="wait" initial={false}>
          <m.p
            key={b.name || (b.needsName ? "wish" : "none")}
            className="font-serif text-[1.45rem] leading-tight break-words"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4, ease }}
          >
            {b.name || copy.unnamed[lang]}
            {!b.name && b.needsName ? <span className="block font-sans text-[0.78rem] text-snow/70">{copy.findingName[lang]}</span> : null}
          </m.p>
        </AnimatePresence>
      </div>
      <ul className="mt-4 space-y-2.5">
        <AnimatePresence initial={false}>
          {b.facets.map((f) => (
            <m.li
              key={f.id}
              layout
              className="flex gap-2.5 text-[0.84rem] leading-snug"
              initial={{ opacity: 0, x: -10, height: 0 }}
              animate={{ opacity: 1, x: 0, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.45, ease }}
            >
              <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full" style={{ background: sun }}>
                <Check aria-hidden className="size-2.5 text-ink" strokeWidth={3.5} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.7rem] tracking-wide text-snow/60">{f.label}</span>
                <span className="flex items-center gap-1.5 text-snow">
                  {f.swatch ? <span aria-hidden className="size-3 rounded-full" style={{ background: `linear-gradient(140deg, ${f.swatch[0]}, ${f.swatch[1]})` }} /> : null}
                  <span className="break-words">{f.value}</span>
                </span>
              </span>
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </m.aside>
  );
}

/** The same brand, small, over the question on narrower screens: mark, name, how far along. */
export function BrandPill({ draft, hookAnswers }: { draft: StartDraft; hookAnswers: HookAnswers }) {
  const { lang } = useLang();
  const b = brandFacets(draft, hookAnswers, lang);
  if (!b.facets.length && !b.name && !b.needsName) return null;
  return (
    <m.div
      data-brand-pill
      className="dream-box mx-auto mb-4 inline-flex max-w-full items-center gap-2.5 rounded-full py-1.5 pr-3 pl-1.5 text-snow min-[1400px]:hidden"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease }}
    >
      <Mark name={b.name} colours={b.colours} size={28} />
      <span className="truncate font-serif text-[1.02rem]">{b.name || copy.unnamed[lang]}</span>
      {/* How far along, once the form has begun (not a discouraging 0%). */}
      {b.percent > 0 ? (
        <>
          <span className="relative grid shrink-0 place-items-center">
            <Ring percent={b.percent} size={26} />
          </span>
          <span className="text-[0.75rem] text-snow/80 tabular-nums">
            {b.percent}% {copy.ready[lang]}
          </span>
        </>
      ) : null}
    </m.div>
  );
}
