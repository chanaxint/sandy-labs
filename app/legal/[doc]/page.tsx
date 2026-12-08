import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalPage } from "@/components/legal/LegalPage";
import { getLegalDoc, isPublished, legalIds } from "@/lib/site/legal";
import { pageMetadata } from "@/lib/site/seo";

/** The legal documents: /legal/privacy, /legal/terms, /legal/cookies, /legal/distance-sales (lib/site/legal.ts). */
export const dynamicParams = false;

export function generateStaticParams() {
  return legalIds.map((doc) => ({ doc }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const doc = getLegalDoc((await params).doc);
  if (!doc) return {};
  return {
    ...pageMetadata({ path: doc.route, title: `${doc.title.en} · Sandy Labs`, description: doc.purpose.en }),
    // Not indexed while it is only a "being prepared" notice.
    ...(isPublished(doc) ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function Page({ params }: { params: Promise<{ doc: string }> }) {
  const doc = getLegalDoc((await params).doc);
  if (!doc) notFound();
  return <LegalPage id={doc.id} />;
}
