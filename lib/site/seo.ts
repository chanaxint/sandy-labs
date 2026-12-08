/**
 * Search and sharing metadata for the public site: the site's address, each page's
 * canonical URL, Open Graph / Twitter cards and the structured data (JSON-LD).
 *
 * The address comes from NEXT_PUBLIC_SITE_URL (lib/supabase/env.ts `siteUrl`); set it to the
 * production origin (https://…) before building for launch, or the canonical URLs, the
 * sitemap and the cards point at localhost.
 *
 * Languages (hreflang): the site is English and Turkish on ONE URL; the language switches in
 * the browser (lib/i18n/lang.tsx) and the server always renders English first. So there is no
 * separate Turkish URL a search engine could be sent to, and declaring `tr` alternates that
 * point at the same English HTML would be wrong. We therefore declare no hreflang alternates
 * and no `og:locale:alternate`. When Turkish gets its own addresses (e.g. /tr/…), add
 * `alternates.languages` ({ en, tr, "x-default" }) to `pageMetadata` below.
 *
 * Structured data states only what the repo knows: the name, the address, the logo, a one-line
 * description and the four services. No street address, phone, founding date, ratings or
 * prices: none exist yet (lib/site/company.ts holds the company facts, all still null).
 */
import type { Metadata } from "next";
import { services, type Service } from "@/lib/ecosystem/services";
import { home } from "@/lib/site/home";
import { siteUrl } from "@/lib/supabase/env";

export const siteName = "Sandy Labs";

/** The default description: the introduction's first line (lib/site/home.ts). */
export const siteDescription = home.introduction.body[0].en;
const siteTitle = `${siteName}: ${home.introduction.title.en.replace(/\.$/, "")}`;

/** Real assets in public/ (never a path that doesn't exist; tests/e2e/seo.spec.ts checks them). */
export const shareImage = { url: "/media/journey/journey-poster.jpg", width: 1920, height: 1080, alt: siteName } as const;
export const logoPath = "/brand/sandy-labs-logo.jpg";

/** An absolute URL on this site. */
export const absoluteUrl = (path = "/") => `${siteUrl()}${path === "/" ? "/" : path}`;

/** Shared by every page (app/layout.tsx): the base for relative URLs and the site-wide defaults. */
export function rootMetadata(): Metadata {
  return {
    metadataBase: new URL(siteUrl()),
    title: siteName,
    description: siteDescription,
    applicationName: siteName,
    openGraph: { siteName, type: "website", locale: "en_US", images: [shareImage] },
    twitter: { card: "summary_large_image", images: [shareImage.url] },
  };
}

/** A public page's metadata: title, description, its canonical URL and its cards. */
export function pageMetadata({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName, type: "website", locale: "en_US", images: [shareImage] },
    twitter: { card: "summary_large_image", title, description, images: [shareImage.url] },
  };
}

export const homeMetadata = () => pageMetadata({ path: "/", title: siteTitle, description: siteDescription });

export const serviceMetadata = (s: Service) =>
  pageMetadata({ path: s.route, title: `${s.name} · ${siteName}`, description: s.summary.en });

/* ------------------------------------------------------------------ structured data */

const orgId = () => `${absoluteUrl("/")}#organization`;

export function organizationLd() {
  return {
    "@type": "Organization",
    "@id": orgId(),
    name: siteName,
    url: absoluteUrl("/"),
    logo: absoluteUrl(logoPath),
    description: home.footer.line.en,
  };
}

export function serviceLd(s: Service) {
  return {
    "@type": "Service",
    "@id": `${absoluteUrl(s.route)}#service`,
    name: s.name,
    url: absoluteUrl(s.route),
    description: s.summary.en,
    slogan: s.tagline.en,
    provider: { "@id": orgId() },
  };
}

/** The home page: the organization and its four services. */
export const homeJsonLd = () => ({ "@context": "https://schema.org", "@graph": [organizationLd(), ...services.map(serviceLd)] });

/** A service page: the service and its provider. */
export const serviceJsonLd = (s: Service) => ({ "@context": "https://schema.org", "@graph": [organizationLd(), serviceLd(s)] });

/** JSON for a <script type="application/ld+json">, with "<" escaped so it can't close the tag. */
export const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
