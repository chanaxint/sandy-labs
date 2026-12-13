"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SaveBots } from "@/components/bots/SaveBots";
import { SetupFlow } from "@/components/bots/SetupFlow";
import { brandBots } from "@/lib/bots/account";
import { loadSetup, saveSetup } from "@/lib/bots/setup/store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { combineSetups, join, setupBots } from "@/lib/bots/setup/combine";
import {
  fromStart,
  greetCopy as g,
  handoffCopy as c,
  keepEach,
  savedEach,
  setupMessage,
} from "@/lib/bots/setup/handoff";
import { sectorOptions } from "@/lib/bots/setup/shared";
import { startHref } from "@/lib/site/botPackages";
import { getService } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";
import { loadDraft } from "@/lib/site/start";
import type { Answers } from "@/lib/bots/setup/types";

/**
 * The customer's own setup of the bots they chose on the bots page (owner's brief, December
 * 2026; docs/business-bots-platform.md): one flow for the whole set, the business asked once,
 * then each bot's questions under its name, and the end: saved on this device, each bot's
 * answers under its own key; then, with accounts connected, saved to their brand's workspace
 * (SaveBots), otherwise "Send to Sandy Labs" (the contact page with a note). Answers given
 * before (a bot set up earlier, the brand's name from the start screen, the brand's saved
 * setup when opened from its workspace with `to`) come back.
 */
export function BotSetupPage({ bots, to }: { bots: string[]; to?: string }) {
  const { lang } = useLang();
  const connected = isSupabaseConfigured();
  /** What the start screen already told us (name, industry), read once on the client. */
  const [start, setStart] = useState<Answers | null>(null);
  /** The brand's saved setup, when opened from its workspace (`to`). */
  const [saved, setSaved] = useState<Record<string, Answers> | null>(
    to && connected ? null : {},
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage, client only
    setStart(fromStart(loadDraft()));
  }, []);
  useEffect(() => {
    if (!to || !connected) return;
    // Opened from the brand's workspace to edit: from the first screen, not the old end.
    const flowId = `set:${setupBots(bots).join("+")}`;
    const d = loadSetup(flowId);
    if (d.done) saveSetup(flowId, { answers: d.answers, at: null, done: false });
    let live = true;
    brandBots(to).then(
      (r) =>
        live &&
        setSaved(
          r.ok ? Object.fromEntries(r.bots.map((b) => [b.bot, b.answers])) : {},
        ),
    );
    return () => {
      live = false;
    };
  }, [to, connected, bots]);
  const base = useMemo(() => combineSetups(bots), [bots]);
  // Once named, the flow speaks of the brand by its name: the business questions sit under it.
  const name = typeof start?.name === "string" ? start.name : "";
  const setup = useMemo(
    () =>
      name
        ? {
            ...base,
            intro: {
              ...base.intro,
              title: {
                en: `Let's set up ${name}'s bots.`,
                tr: `${name} için botlarınızı kuralım.`,
              },
            },
            questions: base.questions.map((q) =>
              q.group?.en === "Your business"
                ? { ...q, group: { en: name, tr: name } }
                : q,
            ),
          }
        : base,
    [base, name],
  );
  const accent = getService("flow")?.accent ?? {
    base: "#4b6f8c",
    soft: "#dfe7ee",
  };

  if (!setup.bots.length) {
    return (
      <main className="grid min-h-dvh place-items-center bg-ivory px-6 text-center text-ink">
        <div>
          <p className="text-[1.1rem]">{c.none[lang]}</p>
          <Link
            href="/bots"
            className="mt-5 inline-block rounded-full bg-ink px-6 py-3 text-ivory"
          >
            {c.back[lang]}
          </Link>
        </div>
      </main>
    );
  }

  const ids = setupBots(bots);
  const seed = (): Answers => ({
    ...(start ?? {}),
    ...join(setup.bots, savedEach(setup.bots)),
    ...join(ids, saved ?? {}),
  });
  const known = Object.keys(start ?? {});
  const back = `/bots/setup?bots=${encodeURIComponent(setup.bots.join(","))}${to ? `&to=${encodeURIComponent(to)}` : ""}`;

  // Wait for the start screen's answers (and the brand's saved setup), so the flow starts from them.
  if (!start || !saved) return <main className="min-h-dvh bg-[#0a1624]" />;

  return (
    <SetupFlow
      dream
      review={false}
      known={known}
      greeting={(a) => <Greeting answers={a} known={known} />}
      setup={setup}
      accent={accent}
      exitHref="/bots"
      seed={seed}
      onFinish={(a) => keepEach(setup.bots, a)}
      done={(a) =>
        connected ? (
          <div data-setup-handoff="account">
            <SaveBots
              bots={setup.bots}
              answers={a}
              sector={loadDraft().sector}
              to={to}
              back={back}
            />
          </div>
        ) : (
          <div data-setup-handoff>
            <p className="mt-4 max-w-[34rem] text-[1.08rem] leading-relaxed text-ink/75">
              {c.body[lang]}
            </p>
            <p className="mt-3 max-w-[34rem] text-stone">{c.files[lang]}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={startHref(setupMessage(setup.bots, a, lang))}
                data-setup-send
                className="rounded-full bg-ink px-7 py-4 text-[1.05rem] font-medium text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {c.send[lang]} →
              </Link>
              <Link
                href="/bots"
                className="rounded-full px-5 py-4 text-stone transition-colors hover:text-ink"
              >
                {c.back[lang]}
              </Link>
            </div>
          </div>
        )
      }
    />
  );
}

/** On the first screen: what the start screen already told us, so it isn't asked again. */
function Greeting({ answers, known }: { answers: Answers; known: string[] }) {
  const { lang } = useLang();
  const facts = known
    .filter(
      (k) => typeof answers[k] === "string" && (answers[k] as string).trim(),
    )
    .map((k) => {
      const v = answers[k] as string;
      if (k === "name") return { k, label: g.nameLabel[lang], value: v };
      return {
        k,
        label: g.sectorLabel[lang],
        value: sectorOptions.find((o) => o.id === v)?.label[lang] ?? v,
      };
    });
  if (!facts.length) return null;
  return (
    <div data-setup-known className="mt-6 max-w-[36rem]">
      <p className="text-ink/75">{g.known[lang]}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {facts.map((f, i) => (
          <li
            key={f.k}
            className="pick-in rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-1.5 text-[0.95rem]"
            style={{ "--i": i + 2 } as React.CSSProperties}
          >
            <span className="text-ink/75">{f.label}:</span> {f.value}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-ink/75">{g.rest[lang]}</p>
    </div>
  );
}
