import type { Metadata } from "next";
import { BotSetupPage } from "@/components/bots/BotSetupPage";

export const metadata: Metadata = {
  title: "Set up your bots · Sandy Labs",
  robots: { index: false, follow: false },
};

/** The setup of the bots chosen on /bots (`?bots=invoices,collections`, `&to=<workspace id>` from a brand's Bots page). */
export default async function Page({ searchParams }: { searchParams: Promise<{ bots?: string | string[]; to?: string | string[] }> }) {
  const { bots, to } = await searchParams;
  // `to`: the brand's workspace it was opened from (its saved setup comes back, saving goes there).
  const brand = typeof to === "string" && /^[0-9a-f-]{36}$/i.test(to) ? to : undefined;
  const ids = (Array.isArray(bots) ? bots.join(",") : (bots ?? "")).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8);
  return <BotSetupPage bots={ids} to={brand} />;
}
