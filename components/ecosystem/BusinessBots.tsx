"use client";

import { SectionHeading } from "@/components/ui/SectionHeading";
import { businessBots, businessBotsCopy as c } from "@/lib/ecosystem/bots";
import { useLang } from "@/lib/i18n/lang";

/**
 * SandyFlow's ready-made business bots (lib/ecosystem/bots.ts): each as what goes in and
 * what comes out. On the service's own soft ground, between what it covers and how to
 * subscribe. The accent comes from the page (`--accent`, `--accent-soft`); `ground` sets a
 * ground of its own with light words (the bots page, at the valley painting's foot).
 */
export function BusinessBots({ ground }: { ground?: string }) {
  const { lang } = useLang();
  // On a ground of its own (the bots page: the valley's foot), light words on it.
  const on = !!ground;
  return (
    <section aria-labelledby="bots-title" className={on ? "on-ground relative -mt-[2px]" : "bg-[var(--accent-soft)] text-ink"} style={on ? { background: ground } : undefined /* a colour or a gradient */}>
      <div className="mx-auto w-full max-w-[80rem] px-6 py-[clamp(5rem,11vw,9.5rem)] md:px-10">
        <SectionHeading id="bots-title" eyebrow={c.eyebrow[lang]} title={c.title[lang]} lede={c.lede[lang]} />
        <ul className="mt-12 grid gap-x-10 md:mt-16 md:grid-cols-2">
          {businessBots.map((bot) => (
            <li key={bot.id} className={`border-t py-7 ${on ? "border-snow/18" : "border-ink/15"}`}>
              <h3 className="font-serif text-[clamp(1.45rem,1.15rem+0.9vw,2rem)] leading-tight">{bot.name[lang]}</h3>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[0.98rem] leading-relaxed">
                <dt className="pt-[0.1rem] text-[0.82rem] text-stone">{c.inputLabel[lang]}</dt>
                <dd className={on ? "text-snow/75" : "text-ink/70"}>{bot.input[lang]}</dd>
                <dt className={`pt-[0.1rem] text-[0.82rem] ${on ? "text-[#f2c18d]" : "text-[var(--accent)]"}`}>{c.outputLabel[lang]}</dt>
                <dd className={on ? "text-snow" : "text-ink"}>{bot.output[lang]}</dd>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
