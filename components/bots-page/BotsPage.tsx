"use client";

import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { BusinessBots } from "@/components/ecosystem/BusinessBots";
import { PageHeader } from "@/components/layout/PageHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SmartLink } from "@/components/ui/SmartLink";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";
import { botsPageCopy as c } from "@/lib/site/botsPage";
import { homeHref } from "@/lib/site/nav";
import { loadDraft } from "@/lib/site/start";

/**
 * The bots page (/bots): where "Lower my costs" leads at the end of the start screen, and the
 * menu's "Business bots". A first version (owner's brief, December 2026: the page itself is
 * designed next): the brand's name from the start screen's answers on this device, then the
 * ready-made bots (lib/ecosystem/bots.ts, as on /flow). Nothing is set up from here yet.
 */
export function BotsPage() {
  const { lang } = useLang();
  const [name, setName] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(loadDraft().brand.name.trim());
  }, []);
  const flow = getService("flow")!;
  const accent = { "--accent": flow.accent.base, "--accent-soft": flow.accent.soft } as CSSProperties;

  return (
    <div style={accent} className="min-h-dvh bg-ivory text-ink">
      <PageHeader />
      <main>
        <section aria-labelledby="bots-page-title" className="relative overflow-hidden bg-[var(--accent-soft)]">
          <div className="mx-auto w-full max-w-[80rem] px-6 pt-[clamp(8.5rem,20vh,12rem)] pb-[clamp(3.5rem,8vw,6rem)] md:px-10">
            <p className="eyebrow">{c.eyebrow[lang]}</p>
            <h1 id="bots-page-title" data-bots-page className="display-1 mt-6 max-w-[52rem]">
              {name ? c.titleNamed[lang].replace("{name}", name) : c.title[lang]}
            </h1>
            <p className="lede mt-6 max-w-[40rem]">{c.lede[lang]}</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <SmartLink href={homeHref("contact")} className="btn btn-solid">
                {c.talk[lang]}
                <span aria-hidden>→</span>
              </SmartLink>
              <SmartLink href="/" className="btn btn-quiet">
                {c.edit[lang]}
              </SmartLink>
            </div>
          </div>
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
        </section>
        <BusinessBots />
      </main>
      <SiteFooter />
    </div>
  );
}
