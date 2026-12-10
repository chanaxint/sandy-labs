import type { Metadata } from "next";
import { HomeEntry } from "@/components/home/HomeEntry";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StartHero } from "@/components/site/StartHero";
import { JsonLd } from "@/components/seo/JsonLd";
import { homeJsonLd, homeMetadata } from "@/lib/site/seo";

export const metadata: Metadata = homeMetadata();

/**
 * The home page is the start screen alone (owner's brief, December 2026): the video on a loop
 * behind "Let's build your brand". The sections that followed it (the valley introduction,
 * ecosystem, how it works, plans, platform, about) are off the page; their components stay in
 * components/home/ for later. Contact has its own page (/contact).
 */
export default function HomePage() {
  return (
    <main>
      <StartHero />
      <HomeEntry />
      <SiteHeader />
      <JsonLd data={homeJsonLd()} />
    </main>
  );
}
