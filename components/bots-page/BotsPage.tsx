"use client";

import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { BusinessBots } from "@/components/ecosystem/BusinessBots";
import { PageHeader } from "@/components/layout/PageHeader";
import { ValleyEarth, ValleyOpening } from "@/components/site/WhatWeDo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SmartLink } from "@/components/ui/SmartLink";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";
import { botsPageCopy as c } from "@/lib/site/botsPage";
import { homeHref } from "@/lib/site/nav";
import { loadDraft } from "@/lib/site/start";
import { whatWeDo } from "@/lib/site/whatWeDo";

/**
 * The bots page (/bots): where "Lower my costs" leads at the end of the start screen, and the
 * menu's "Business bots". A first version (owner's brief, December 2026: the page itself is
 * designed next): the valley painting as its opening (the village rising a little with the
 * scroll) under the brand's name from the start screen's answers on this device, then the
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
    <div style={{ ...accent, background: whatWeDo.night }} className="min-h-dvh text-ink">
      <PageHeader logoOnly />
      <main>
        {/* The valley painting opens the page, the village rising a little with the scroll. */}
        <ValleyOpening id="bots-opening" eager continues>
          <div className="absolute top-[clamp(6.5rem,17vh,11rem)] right-6 left-6 text-ink md:right-auto md:left-[clamp(1.5rem,6vw,6.5rem)] md:max-w-[46rem]">
            <h1 id="bots-page-title" data-bots-page className="display-1">
              {name ? c.titleNamed[lang].replace("{name}", name) : c.title[lang]}
            </h1>
            <p className="lede mt-6 max-w-[38rem] text-ink/85">{c.lede[lang]}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <SmartLink href={homeHref("contact")} className="btn btn-solid">
                {c.talk[lang]}
                <span aria-hidden>→</span>
              </SmartLink>
              <SmartLink href="/" className="btn btn-quiet bg-ivory/60 backdrop-blur-sm">
                {c.edit[lang]}
              </SmartLink>
            </div>
          </div>
        </ValleyOpening>
        {/* Under the painting, its earth goes on down into the dark; the bots stand on it. */}
        <ValleyEarth>
          <BusinessBots ground="transparent" />
        </ValleyEarth>
      </main>
      <SiteFooter ground={whatWeDo.night} />
    </div>
  );
}
