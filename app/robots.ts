import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site/seo";

/** The public site is open to crawlers; the Studio, the account pages and the API are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/studio", "/dashboard", "/account", "/workspace", "/auth", "/api"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
