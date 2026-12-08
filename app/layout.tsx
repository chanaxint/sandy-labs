import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "lenis/dist/lenis.css";
import "./globals.css";
import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { SmoothScroll } from "@/components/scroll/SmoothScroll";
import { LangProvider } from "@/lib/i18n/lang";
import { rootMetadata } from "@/lib/site/seo";

const instrument = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-instrument", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  // metadataBase (NEXT_PUBLIC_SITE_URL), the default description and share cards: lib/site/seo.ts.
  ...rootMetadata(),
  // Chrome's own signal not to offer a translation (with translate="no" below).
  other: { google: "notranslate" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // translate="no": the site has its own Turkish (the menu's language switch); a browser's
    // machine translation would put the story's lines out of order.
    <html lang="en" translate="no" className={`${instrument.variable} ${serif.variable}`}>
      <body>
        <SmoothScroll />
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
