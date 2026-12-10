import type { Metadata } from "next";
import { BotsPage } from "@/components/bots-page/BotsPage";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata({
  path: "/bots",
  title: "Business bots | Sandy Labs",
  description: "Ready-made bots for the routine work of a business: invoices, collections, quotes, reports and customer messages.",
});

export default function Page() {
  return <BotsPage />;
}
