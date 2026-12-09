import type { Metadata } from "next";
import { HomeEntry } from "@/components/home/HomeEntry";
import { HomeAbout, HomeContact, HomeEcosystem, HomeHowItWorks, HomeIntroduction, HomePlatform } from "@/components/home/HomeSections";
import { HomePlans } from "@/components/home/HomePlans";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StartHero } from "@/components/site/StartHero";
import { WhatWeDo } from "@/components/site/WhatWeDo";
import { JsonLd } from "@/components/seo/JsonLd";
import { isContactConfigured } from "@/lib/contact/config";
import { homeJsonLd, homeMetadata } from "@/lib/site/seo";

export const metadata: Metadata = homeMetadata();

export default function HomePage() {
  return (
    <main>
      {/* 1. The start: the video on a loop behind "Let's build your brand" (the journey film is off the page; its code and media are kept for later). */}
      <StartHero />
      {/* 2–8. Sandy Labs: the introduction (opening on the valley), the ecosystem, how it works, plans, the platform, about, contact. */}
      <div id="introduction">
        <WhatWeDo />
        <HomeIntroduction />
      </div>
      <HomeEcosystem />
      <HomeHowItWorks />
      <HomePlans />
      <HomePlatform />
      <HomeAbout />
      {/* Decided when the page is built (it is static); the action checks again per message. */}
      <HomeContact contactReady={isContactConfigured()} />
      <SiteFooter />
      <HomeEntry />
      <SiteHeader />
      <JsonLd data={homeJsonLd()} />
    </main>
  );
}
