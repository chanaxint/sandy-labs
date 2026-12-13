"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { businessBots } from "@/lib/ecosystem/bots";
import { pricePending } from "@/lib/ecosystem/plans";
import { botPackagesCopy as c, ownSetMessage, startHref } from "@/lib/site/botPackages";

type Lang = "en" | "tr";
const sun = "#f2c18d";

/**
 * "Build your own set" (owner's brief, December 2026): every ready-made bot as a toggle, the
 * ones picked on the start screen already in, a live count, and "Start with my set" to the
 * contact page with exactly those bots written in. Until they touch a toggle the set follows
 * `picked` (it loads after the first render). No price: "Pricing announced at launch".
 */
export function BotBuilder({ picked, lang, index }: { picked: string[]; lang: Lang; index: number }) {
  const [own, setOwn] = useState<string[] | null>(null);
  const chosen = own ?? picked.filter((t) => businessBots.some((b) => b.id === t));
  const toggle = (id: string) =>
    setOwn(chosen.includes(id) ? chosen.filter((t) => t !== id) : businessBots.map((b) => b.id).filter((t) => t === id || chosen.includes(t)));
  const ready = chosen.length > 0;

  return (
    <article
      data-bot-package="own"
      className="bot-package flex flex-col gap-6 rounded-[1.75rem] border border-snow/12 bg-snow/[0.03] p-6 md:col-span-2 lg:col-span-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10"
      style={{ "--i": index } as CSSProperties}
    >
      <div className="min-w-0 flex-1">
        <p className="text-[0.78rem] tracking-[0.16em] text-snow/60 uppercase">{c.build[lang]}</p>
        <h3 className="mt-3 font-serif text-[1.65rem] leading-[1.12] text-snow">{c.buildFeeling[lang]}</h3>
        <p className="mt-3 text-[0.95rem] text-snow/70">{c.buildHint[lang]}</p>
        <div role="group" aria-label={c.build[lang]} className="mt-5 flex flex-wrap gap-2">
          {businessBots.map((b) => {
            const on = chosen.includes(b.id);
            return (
              <button
                key={b.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                data-build-bot={b.id}
                onClick={() => toggle(b.id)}
                className={`bot-chip inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[0.92rem] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c18d] ${
                  on ? "border-[#f2c18d] bg-[#f2c18d]/[0.12] text-snow" : "border-snow/20 text-snow/75 hover:border-snow/50 hover:text-snow"
                }`}
              >
                <span
                  aria-hidden
                  className="bot-chip-mark grid size-4 place-items-center rounded-full border text-[0.65rem] leading-none"
                  style={on ? { background: sun, borderColor: sun, color: "#1a140c" } : { borderColor: "rgb(246 247 244 / 0.35)" }}
                >
                  {on ? "✓" : ""}
                </span>
                {b.name[lang]}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-3 lg:w-[15rem]">
        <p className="text-snow" aria-live="polite">
          <span data-build-count className="font-serif text-[2rem] leading-none">{chosen.length}</span>{" "}
          <span className="text-[0.9rem] text-snow/70">{c.buildCount[lang]}</span>
        </p>
        <p className="text-[0.82rem] text-snow/55">{pricePending[lang]}</p>
        {ready ? (
          <Link
            href={startHref(ownSetMessage(chosen, lang))}
            data-start-package="own"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-snow px-5 py-3 text-[0.95rem] font-medium text-[#0b0b0b] transition-colors hover:bg-white"
          >
            {c.buildStart[lang]}
            <span aria-hidden>→</span>
          </Link>
        ) : (
          <span
            aria-disabled="true"
            data-start-package="own"
            className="inline-flex items-center justify-center rounded-full border border-snow/15 px-5 py-3 text-[0.95rem] text-snow/45"
          >
            {c.buildEmpty[lang]}
          </span>
        )}
      </div>
    </article>
  );
}
