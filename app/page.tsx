import type { Metadata } from "next";
import { HomeEntry } from "@/components/home/HomeEntry";
import { HomeOpening } from "@/components/site/HomeOpening";
import { LoadingScreen } from "@/components/site/LoadingScreen";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StartHero } from "@/components/site/StartHero";
import { JsonLd } from "@/components/seo/JsonLd";
import { homeJsonLd, homeMetadata } from "@/lib/site/seo";

export const metadata: Metadata = homeMetadata();

/**
 * The home page is the start screen alone (owner's brief, December 2026): the video on a loop
 * behind "Let's build your brand". It opens with the loading screen, then the logo over the
 * clouds and the start button; the camera goes down into the clouds onto it (HomeOpening). The sections that followed it (the valley introduction,
 * ecosystem, how it works, plans, platform, about) are off the page; their components stay in
 * components/home/ for later. Contact has its own page (/contact).
 */
export default function HomePage() {
  return (
    <main>
      <StartHero />
      <HomeEntry />
      <HomeOpening />
      <SiteHeader />
      <LoadingScreen />
      <JsonLd data={homeJsonLd()} />
    </main>
  );
}
