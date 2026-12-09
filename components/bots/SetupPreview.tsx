"use client";

import { SetupFlow } from "@/components/bots/SetupFlow";
import { botSetups } from "@/lib/bots/setup";
import { getService } from "@/lib/ecosystem/services";

/** The setup flow of one bot, in SandyFlow's colours, showing the engine settings at the end. */
export function SetupPreview({ bot }: { bot: string }) {
  const accent = getService("flow")?.accent ?? { base: "#4b6f8c", soft: "#dfe7ee" };
  return <SetupFlow setup={botSetups[bot]} accent={accent} showSettings />;
}
