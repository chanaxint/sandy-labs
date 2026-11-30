"use client";

import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SmartLink } from "@/components/ui/SmartLink";
import { bundles, formatPrice } from "@/lib/ecosystem/plans";
import { getService, services } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";
import { home } from "@/lib/site/home";
import { homeHref } from "@/lib/site/nav";

/**
 * The plans (lib/ecosystem/plans.ts): the three bundles, the suggested one marked, then the
 * four services, each of which can be subscribed to on its own. Prices are not set yet, so
 * each plan says so (`formatPrice`). Every plan starts in Create my website (`/#create`).
 */
export function HomePlans() {
  const { lang } = useLang();
  const c = home.plans;
  return (
    <Section id="plans" tone="cream" labelledBy="plans-title">
      <SectionHeading id="plans-title" eyebrow={c.eyebrow[lang]} title={c.title[lang]} lede={c.lede[lang]} />

      <ul className="mt-14 grid gap-5 md:mt-20 lg:grid-cols-3">
        {bundles.map((plan) => (
          <li
            key={plan.id}
            className={`flex flex-col rounded-[1.25rem] border p-6 md:p-8 ${plan.featured ? "border-ink/45 bg-ivory" : "border-line"}`}
          >
            <p className="eyebrow flex min-h-[1.75rem] flex-wrap items-center gap-3">
              <span>{c.bundle[lang]}</span>
              {plan.featured ? (
                <span className="rounded-full border border-ink/30 px-3 py-1 text-[0.68rem] tracking-[0.14em] text-ink">{c.featured[lang]}</span>
              ) : null}
            </p>
            <h3 className="display-3 mt-4">{plan.name[lang]}</h3>
            <p className="mt-3 leading-relaxed text-ink/75">{plan.pitch[lang]}</p>
            <p className="mt-5 text-[0.95rem] text-stone">{formatPrice(plan, lang)}</p>

            <ul className="mt-6 space-y-2.5 border-t border-line pt-6">
              {plan.outcomes.map((o) => (
                <li key={o.en} className="flex gap-3 leading-snug">
                  <span aria-hidden className="text-stone">
                    —
                  </span>
                  <span>{o[lang]}</span>
                </li>
              ))}
            </ul>

            <p className="eyebrow mt-7">{c.includes[lang]}</p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[0.92rem]">
              {plan.services.map((id) => {
                const s = getService(id)!;
                return (
                  <li key={id} className="flex items-center gap-2">
                    <span aria-hidden className="size-1.5 rounded-full" style={{ background: s.accent.base }} />
                    {s.name}
                  </li>
                );
              })}
            </ul>

            <div className="mt-auto pt-8">
              <SmartLink href={homeHref("create")} className={`btn ${plan.featured ? "btn-solid" : "btn-quiet"}`}>
                {c.cta[lang].replace("{plan}", plan.name[lang])}
                <span aria-hidden>→</span>
              </SmartLink>
            </div>
          </li>
        ))}
      </ul>

      {/* A single service on its own. */}
      <div className="mt-16 md:mt-20">
        <p className="eyebrow">{c.singleTitle[lang]}</p>
        <p className="mt-3 max-w-[40rem] leading-relaxed text-ink/75">{c.singleNote[lang]}</p>
        <ul className="mt-6 grid border-t border-line sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-4">
          {services.map((s) => (
            <li key={s.id} className="border-b border-line">
              <SmartLink href={s.route} className="group flex items-center justify-between gap-4 py-4">
                <span className="flex items-center gap-3">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: s.accent.base }} />
                  <span className="font-serif text-[1.3rem]">{s.name}</span>
                </span>
                <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">
                  →
                </span>
              </SmartLink>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
