"use client";

import Link from "next/link";
import { useMemo } from "react";
import { SetupFlow } from "@/components/bots/SetupFlow";
import { combineSetups, join } from "@/lib/bots/setup/combine";
import { handoffCopy as c, keepEach, savedEach, setupMessage } from "@/lib/bots/setup/handoff";
import { startHref } from "@/lib/site/botPackages";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";
import { loadDraft } from "@/lib/site/start";
import type { Answers } from "@/lib/bots/setup/types";

/**
 * The customer's own setup of the bots they chose on the bots page (owner's brief, December
 * 2026; docs/business-bots-platform.md): one flow for the whole set, the business asked once,
 * then each bot's questions under its name, a review, and the end: saved on this device, each
 * bot's answers under its own key, and "Send to Sandy Labs" (the contact page with a note).
 * Answers given before (a bot set up earlier, the brand's name from the start screen) come back.
 */
export function BotSetupPage({ bots }: { bots: string[] }) {
  const { lang } = useLang();
  const setup = useMemo(() => combineSetups(bots), [bots]);
  const accent = getService("flow")?.accent ?? { base: "#4b6f8c", soft: "#dfe7ee" };

  if (!setup.bots.length) {
    return (
      <main className="grid min-h-dvh place-items-center bg-ivory px-6 text-center text-ink">
        <div>
          <p className="text-[1.1rem]">{c.none[lang]}</p>
          <Link href="/bots" className="mt-5 inline-block rounded-full bg-ink px-6 py-3 text-ivory">
            {c.back[lang]}
          </Link>
        </div>
      </main>
    );
  }

  const seed = (): Answers => {
    const a = join(setup.bots, savedEach(setup.bots));
    const brand = loadDraft().brand?.name?.trim();
    return !a.name && brand ? { ...a, name: brand } : a;
  };

  return (
    <SetupFlow
      setup={setup}
      accent={accent}
      exitHref="/bots"
      seed={seed}
      onFinish={(a) => keepEach(setup.bots, a)}
      done={(a) => (
        <div data-setup-handoff>
          <p className="mt-4 max-w-[34rem] text-[1.08rem] leading-relaxed text-ink/75">{c.body[lang]}</p>
          <p className="mt-3 max-w-[34rem] text-stone">{c.files[lang]}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={startHref(setupMessage(setup.bots, a, lang))}
              data-setup-send
              className="rounded-full bg-ink px-7 py-4 text-[1.05rem] font-medium text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {c.send[lang]} →
            </Link>
            <Link href="/bots" className="rounded-full px-5 py-4 text-stone transition-colors hover:text-ink">
              {c.back[lang]}
            </Link>
          </div>
        </div>
      )}
    />
  );
}
