import type { Metadata } from "next";
import { BotSetupPage } from "@/components/bots/BotSetupPage";

export const metadata: Metadata = {
  title: "Set up your bots · Sandy Labs",
  robots: { index: false, follow: false },
};

/** The setup of the bots chosen on /bots (`?bots=invoices,collections`). */
export default async function Page({ searchParams }: { searchParams: Promise<{ bots?: string | string[] }> }) {
  const { bots } = await searchParams;
  const ids = (Array.isArray(bots) ? bots.join(",") : (bots ?? "")).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8);
  return <BotSetupPage bots={ids} />;
}
