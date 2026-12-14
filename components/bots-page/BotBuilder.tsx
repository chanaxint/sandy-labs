"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { businessBots } from "@/lib/ecosystem/bots";
import { pricePending } from "@/lib/ecosystem/plans";
import { setupHref } from "@/lib/bots/setup/handoff";
import { botPackagesCopy as c } from "@/lib/site/botPackages";

type Lang = "en" | "tr";
const sun = "#f2c18d";

/**
 * "Build your own set" (owner's brief, December 2026): a card standing beside the sets (it
 * stands out when their picks spread over several sets), every
 * ready-made bot as a toggle row, the ones picked on the start screen already in, a live count,
 * and "Start with my set" to their setup (/bots/setup) for exactly those bots. Until they
 * touch a toggle the set follows `picked` (it loads after the first render). No price: "Pricing
 * announced at launch". Rows come in one after another with the card (CSS, `.bot-row`); a
 * ticked mark pops and the count bumps (CSS keyframes, keyed so they play on each change).
 */
export function BotBuilder({ picked, lang, index, fits = false }: { picked: string[]; lang: Lang; index: number; fits?: boolean }) {
  const [own, setOwn] = useState<string[] | null>(null);
  const chosen = own ?? picked.filter((t) => businessBots.some((b) => b.id === t));
  const toggle = (id: string) =>
    setOwn(chosen.includes(id) ? chosen.filter((t) => t !== id) : businessBots.map((b) => b.id).filter((t) => t === id || chosen.includes(t)));
  const ready = chosen.length > 0;

  return (
    <article
      data-bot-package="own"
      data-fits={fits || undefined}
      className={`bot-package relative flex flex-col rounded-[1.75rem] border p-6 md:col-span-2 xl:col-span-4 ${fits ? "border-[#f2c18d] bg-[#f2c18d]/[0.07]" : "border-dashed border-[#f2c18d]/45 bg-[#f2c18d]/[0.035]"}`}
      style={{ "--i": index } as CSSProperties}
    >
      {/* Their picks spread over several sets: this card already holds them all. */}
      {fits ? (
        <span className="absolute -top-3 left-6 rounded-full px-3 py-1 text-[0.72rem] whitespace-nowrap text-[#1a140c]" style={{ background: sun }}>
          {c.fits[lang]}
        </span>
      ) : null}
      <p className="text-[0.78rem] tracking-[0.16em] text-[#f2c18d]/85 uppercase">{c.build[lang]}</p>
      <h3 className="mt-4 font-serif text-[1.65rem] leading-[1.12] text-snow">{c.buildFeeling[lang]}</h3>
      <p className="mt-3 text-[0.85rem] leading-snug text-snow/60">{c.buildHint[lang]}</p>
      <div role="group" aria-label={c.build[lang]} className="mt-5 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
        {businessBots.map((b, i) => {
          const on = chosen.includes(b.id);
          return (
            <button
              key={b.id}
              type="button"
              role="checkbox"
              aria-checked={on}
              data-build-bot={b.id}
              onClick={() => toggle(b.id)}
              className={`bot-row flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-[0.93rem] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#f2c18d] ${
                on ? "bg-[#f2c18d]/[0.1] text-snow" : "text-snow/70 hover:bg-snow/[0.05] hover:text-snow"
              }`}
              style={{ "--r": i } as CSSProperties}
            >
              <span
                aria-hidden
                className="bot-tick grid size-[1.05rem] shrink-0 place-items-center rounded-full border text-[0.62rem] leading-none transition-colors"
                style={on ? { background: sun, borderColor: sun, color: "#1a140c" } : { borderColor: "rgb(246 247 244 / 0.35)" }}
              >
                {on ? "✓" : ""}
              </span>
              <span className="min-w-0">{b.name[lang]}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-auto pt-6 text-snow" aria-live="polite">
        <span key={chosen.length} data-build-count className="bot-count inline-block font-serif text-[1.9rem] leading-none">
          {chosen.length}
        </span>{" "}
        <span className="text-[0.88rem] text-snow/70">{c.buildCount[lang]}</span>
      </p>
      <p className="mt-2 text-[0.82rem] text-snow/55">{pricePending[lang]}</p>
      {ready ? (
        <Link
          href={setupHref(chosen)}
          data-start-package="own"
          className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-[#f2c18d] px-6 py-3 md:min-w-[16rem] md:self-start text-[0.92rem] font-medium whitespace-nowrap text-[#1a140c] transition-colors hover:bg-[#f6d2ab]"
        >
          {c.buildStart[lang]}
          <span aria-hidden>→</span>
        </Link>
      ) : (
        <span
          aria-disabled="true"
          data-start-package="own"
          className="mt-3 inline-flex items-center justify-center rounded-full border border-snow/15 px-6 py-3 md:min-w-[16rem] md:self-start text-[0.92rem] whitespace-nowrap text-snow/45"
        >
          {c.buildEmpty[lang]}
        </span>
      )}
    </article>
  );
}
