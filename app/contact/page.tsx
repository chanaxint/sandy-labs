import type { Metadata } from "next";
import { HomeContact } from "@/components/home/HomeSections";
import { PageHeader } from "@/components/layout/PageHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { isContactConfigured } from "@/lib/contact/config";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata({
  path: "/contact",
  title: "Contact | Sandy Labs",
  description: "Write to Sandy Labs about your brand, your website or the business bots.",
});

/** Contact on its own page, now that the home page is the start screen alone. */
export default function ContactPage() {
  return (
    <div className="min-h-dvh bg-ivory text-ink">
      <PageHeader />
      <main className="pt-16 md:pt-[4.5rem]">
        {/* Decided when the page is built (it is static); the action checks again per message. */}
        <HomeContact contactReady={isContactConfigured()} />
      </main>
      <SiteFooter />
    </div>
  );
}
