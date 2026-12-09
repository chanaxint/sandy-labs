/** The setup flows by bot id (lib/ecosystem/bots.ts ids map onto these as each is written). */
import { assistantSetup } from "@/lib/bots/setup/assistant";
import type { BotSetup } from "@/lib/bots/setup/types";

export const botSetups: Record<string, BotSetup> = {
  assistant: assistantSetup,
};
