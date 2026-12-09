/**
 * Where a bot's setup answers are kept while the customer goes through the questions.
 * Until accounts are connected (Supabase), on this device only (localStorage), like the
 * brand start flow; afterwards the same shape goes to `bot_installs.settings` and
 * `setup_step` (docs/business-bots-platform.md).
 */
import type { Answers } from "@/lib/bots/setup/types";

export type SetupDraft = { v: 1; answers: Answers; at: string | null; done: boolean; savedAt: string };

const key = (bot: string) => `sandy-bot-setup:${bot}`;

export function loadSetup(bot: string): SetupDraft {
  const empty: SetupDraft = { v: 1, answers: {}, at: null, done: false, savedAt: "" };
  try {
    const raw = localStorage.getItem(key(bot));
    if (!raw) return empty;
    const d = JSON.parse(raw) as SetupDraft;
    return d && d.v === 1 && typeof d.answers === "object" ? d : empty;
  } catch {
    return empty;
  }
}

export function saveSetup(bot: string, d: Omit<SetupDraft, "v" | "savedAt">) {
  try {
    localStorage.setItem(key(bot), JSON.stringify({ v: 1, ...d, savedAt: new Date().toISOString() }));
  } catch {
    // Storage blocked: the answers live for this visit only.
  }
}

export function clearSetup(bot: string) {
  try {
    localStorage.removeItem(key(bot));
  } catch {
    // Nothing saved.
  }
}
