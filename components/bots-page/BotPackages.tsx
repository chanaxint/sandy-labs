"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BotBuilder } from "@/components/bots-page/BotBuilder";
import { businessBots } from "@/lib/ecosystem/bots";
import { pricePending } from "@/lib/ecosystem/plans";
import { setupHref } from "@/lib/bots/setup/handoff";
import { bestFit, botPackages, botPackagesCopy as c, customMessage, startHref } from "@/lib/site/botPackages";

type Lang = "en" | "tr";
const sun = "#f2c18d";

/**
 * The bots page's packages, under its closing line (lib/site/botPackages.ts): one card per
 * set, its feeling large, the bots it holds (theirs marked), "Pricing announced at launch", and
 * "Let's start with this set" to the set's setup (/bots/setup). The set that fits
 * the work they picked on the start screen stands out. Last, a wide card for a bot built for
 * them (their own words if they wrote some), priced separately. Beside the sets, their own set
 * from the ready-made bots (BotBuilder). The cards come in one after another as the row is
 * reached, and hover lifts a card (CSS).
 */
export function BotPackages({ picked, ownWork, lang }: { picked: string[]; ownWork: string; lang: Lang }) {
  const fit = bestFit(picked);
  // The cards come in one after another when the row reaches the screen (CSS `pack-in`).
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setSeen(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setSeen(true);
        io.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      data-bot-packages
      data-in={seen || undefined}
      className="mx-auto mt-14 grid max-w-[80rem] gap-4 text-left md:grid-cols-2 xl:grid-cols-4"
    >
      {botPackages.map((p, i) => {
        const on = p.id === fit;
        return (
          <article
            key={p.id}
            data-bot-package={p.id}
            data-fits={on || undefined}
            className={`bot-package relative flex flex-col rounded-[1.75rem] border p-6 xl:p-5 ${on ? "border-[#f2c18d] bg-[#f2c18d]/[0.07]" : "border-snow/12 bg-snow/[0.03]"}`}
            style={{ "--i": i } as CSSProperties}
          >
            {/* On the card's top edge, so the set's name keeps its line. */}
            {on ? (
              <span className="absolute -top-3 left-6 rounded-full px-3 py-1 text-[0.72rem] whitespace-nowrap text-[#1a140c]" style={{ background: sun }}>
                {c.fits[lang]}
              </span>
            ) : null}
            <p className="text-[0.78rem] tracking-[0.16em] text-snow/60 uppercase">{p.name[lang]}</p>
            <h3 className="mt-4 font-serif text-[1.65rem] leading-[1.12] text-snow">{p.feeling[lang]}</h3>
            <ul className="mt-6 grid gap-2.5 text-[0.95rem] text-snow/85">
              {businessBots
                .filter((b) => p.bots.includes(b.id))
                .map((b) => {
                  const mine = picked.includes(b.id);
                  return (
                    <li key={b.id} className="flex items-baseline gap-2.5">
                      <span aria-hidden className="size-1.5 shrink-0 -translate-y-[0.2em] rounded-full" style={{ background: mine ? sun : "rgb(246 247 244 / 0.4)" }} />
                      <span>
                        {b.name[lang]}
                        {mine ? <span className="ml-1.5 text-[0.75rem] whitespace-nowrap text-[#f2c18d]">({c.yours[lang]})</span> : null}
                      </span>
                    </li>
                  );
                })}
            </ul>
            <p className="mt-auto pt-7 text-[0.82rem] text-snow/55">{pricePending[lang]}</p>
            <Link
              href={setupHref(p.bots)}
              data-start-package={p.id}
              className={`mt-3 inline-flex items-center justify-center gap-2 rounded-full px-4 py-3 text-[0.92rem] font-medium whitespace-nowrap transition-colors ${
                on ? "bg-[#f2c18d] text-[#1a140c] hover:bg-[#f6d2ab]" : "bg-snow text-[#0b0b0b] hover:bg-white"
              }`}
            >
              {c.start[lang]}
              <span aria-hidden>→</span>
            </Link>
          </article>
        );
      })}

      {/* Their own set from the ready-made bots: a card standing beside the sets. */}
      <BotBuilder picked={picked} lang={lang} index={botPackages.length} fits={!fit && picked.some((t) => businessBots.some((b) => b.id === t))} />

      {/* A bot built for them: wide, last. */}
      <article
        data-bot-package="custom"
        className="bot-package flex flex-col gap-6 rounded-[1.75rem] border border-dashed border-snow/25 p-6 md:col-span-2 md:flex-row md:items-center md:justify-between xl:col-span-4"
        style={{ "--i": botPackages.length + 1 } as CSSProperties}
      >
        <div className="max-w-[40rem]">
          <p className="text-[0.78rem] tracking-[0.16em] text-snow/60 uppercase">{c.custom[lang]}</p>
          <h3 className="mt-3 font-serif text-[1.65rem] leading-[1.12] text-snow">{c.customFeeling[lang]}</h3>
          <p className="mt-3 text-[0.95rem] text-snow/70">{c.customNote[lang]}</p>
          {ownWork.trim() ? (
            <p data-own-work className="mt-3 text-[0.95rem] text-snow/85">
              <span className="text-[#f2c18d]">{c.customYours[lang]}:</span> “{ownWork.trim()}”
            </p>
          ) : null}
        </div>
        <Link
          href={startHref(customMessage(ownWork, lang))}
          data-start-package="custom"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-snow/40 px-6 py-3 text-[0.95rem] text-snow transition-colors hover:border-snow"
        >
          {c.customStart[lang]}
          <span aria-hidden>→</span>
        </Link>
      </article>
      <p className="text-center text-[0.85rem] text-snow/55 md:col-span-2 xl:col-span-4">{c.setup[lang]}</p>
    </div>
  );
}
