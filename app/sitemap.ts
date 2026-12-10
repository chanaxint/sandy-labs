import type { MetadataRoute } from "next";
import { services } from "@/lib/ecosystem/services";
import { isPublished, legalDocs } from "@/lib/site/legal";
import { absoluteUrl } from "@/lib/site/seo";

/**
 * The public pages: home, the bots page, contact, the four service pages, and the legal documents that are
 * published (lib/site/legal.ts; none while they are being prepared). Account pages, the
 * Studio and the API are not listed (app/robots.ts keeps crawlers out of them).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl("/"), changeFrequency: "monthly", priority: 1 },
    { url: absoluteUrl("/bots"), changeFrequency: "monthly", priority: 0.8 },
    { url: absoluteUrl("/contact"), changeFrequency: "yearly", priority: 0.5 },
    ...services.map((s) => ({ url: absoluteUrl(s.route), changeFrequency: "monthly" as const, priority: 0.8 })),
    ...legalDocs.filter(isPublished).map((d) => ({ url: absoluteUrl(d.route), changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
}
