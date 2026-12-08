import { ldJson } from "@/lib/site/seo";

/** Structured data for search engines (lib/site/seo.ts); not executed, so the CSP is unaffected. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(data) }} />;
}
