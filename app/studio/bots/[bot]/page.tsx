import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SetupPreview } from "@/components/bots/SetupPreview";
import { botSetups } from "@/lib/bots/setup";

export const metadata: Metadata = {
  title: "Bot setup preview · Sandy Labs",
  robots: { index: false, follow: false },
};

/**
 * Internal preview of a bot's setup flow (behind the Studio lock, proxy.ts), until the
 * workspace pages are connected: answers stay on this device, and the end shows the settings
 * the bot engine would receive.
 */
export default async function BotSetupPreviewPage({ params }: { params: Promise<{ bot: string }> }) {
  const { bot } = await params;
  if (!botSetups[bot]) notFound();
  return <SetupPreview bot={bot} />;
}
