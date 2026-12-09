"use client";

import { SectionHeading } from "@/components/ui/SectionHeading";
import { businessBots, businessBotsCopy as c } from "@/lib/ecosystem/bots";
import { useLang } from "@/lib/i18n/lang";

/**
 * SandyFlow's ready-made business bots (lib/ecosystem/bots.ts): each as what goes in and
 * what comes out. On the service's own soft ground, between what it covers and how to
 * subscribe. The accent comes from the page (`--accent`, `--accent-soft`).
 */
export function BusinessBots() {
  const { lang } = useLang();
  return (
    <section aria-labelledby="bots-title" className="bg-[var(--accent-soft)] text-ink">
      <div className="mx-auto w-full max-w-[80rem] px-6 py-[clamp(5rem,11vw,9.5rem)] md:px-10">
        <SectionHeading id="bots-title" eyebrow={c.eyebrow[lang]} title={c.title[lang]} lede={c.lede[lang]} />
        <ul className="mt-12 grid gap-x-10 md:mt-16 md:grid-cols-2">
          {businessBots.map((bot) => (
            <li key={bot.id} className="border-t border-ink/15 py-7">
              <h3 className="font-serif text-[clamp(1.45rem,1.15rem+0.9vw,2rem)] leading-tight">{bot.name[lang]}</h3>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[0.98rem] leading-relaxed">
                <dt className="pt-[0.1rem] text-[0.82rem] text-stone">{c.inputLabel[lang]}</dt>
                <dd className="text-ink/70">{bot.input[lang]}</dd>
                <dt className="pt-[0.1rem] text-[0.82rem] text-[var(--accent)]">{c.outputLabel[lang]}</dt>
                <dd className="text-ink">{bot.output[lang]}</dd>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
