"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { actionErrors, clientError } from "@/lib/account/copy";
import { saveBots } from "@/lib/bots/account";
import { workspaceBotsCopy as c } from "@/lib/bots/accountCopy";
import { botConnections, connectionsCopy } from "@/lib/bots/connections";
import { businessBotIds, type BusinessBotId } from "@/lib/bots/ids";
import { botSetups } from "@/lib/bots/setup";
import { savedEach } from "@/lib/bots/setup/handoff";
import type { BotInstallStatus } from "@/lib/db/types";
import { businessBots } from "@/lib/ecosystem/bots";
import { useLang } from "@/lib/i18n/lang";

export type InstallView = { bot: BusinessBotId; status: BotInstallStatus; pending: boolean; updatedAt: string };

const steps = ["setup", "connect", "try", "live"] as const;
type Step = (typeof steps)[number];

/** Where a bot stands on its way: the step it is on (the ones before it are done). */
function stepOf(status: BotInstallStatus): Step {
  if (status === "setup") return "setup";
  if (status === "ready") return "connect";
  if (status === "testing") return "try";
  return "live";
}

const editHref = (workspaceId: string, bot: string) => `/bots/setup?bots=${bot}&to=${workspaceId}`;

/**
 * The workspace's Bots page (docs/business-bots-platform.md, "How a customer gets a bot"):
 * each bot set up for this brand with its four steps as they really stand (nothing shown as
 * working unless the bot engine said so), then the bots not set up yet, and the setups made
 * on this device before signing in, offered to this brand.
 */
export function WorkspaceBots({ workspaceId, installs, engine, plan }: { workspaceId: string; installs: InstallView[]; engine: boolean; plan?: ReactNode }) {
  const { lang } = useLang();
  const mine = new Set(installs.map((i) => i.bot));
  const others = businessBotIds.filter((b) => !mine.has(b));
  const waiting = !engine && installs.some((i) => i.status !== "setup");
  return (
    <div className="grid gap-12" data-workspace-bots>
      <header>
        <p className="eyebrow">{c.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4">{c.title[lang]}</h2>
        <p className="mt-4 max-w-[44rem] leading-relaxed text-ink/80">{c.lede[lang]}</p>
        {!engine ? (
          <p data-engine-off className="mt-5 max-w-[44rem] rounded-2xl border border-line bg-cream px-5 py-4 text-[0.98rem] leading-relaxed">
            {c.engineOff[lang]}
          </p>
        ) : null}
      </header>

      {plan}

      <DeviceSetups workspaceId={workspaceId} skip={installs.filter((i) => i.status !== "setup").map((i) => i.bot)} />

      {installs.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {installs.map((i) => (
            <InstallCard key={i.bot} install={i} workspaceId={workspaceId} waiting={waiting} engine={engine} />
          ))}
        </ul>
      ) : (
        <p className="text-stone">{c.none[lang]}</p>
      )}

      {others.length ? (
        <section aria-labelledby="more-bots">
          <h3 id="more-bots" className="text-[0.78rem] font-medium tracking-[0.16em] text-stone uppercase">
            {c.others[lang]}
          </h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {others.map((bot) => {
              const b = businessBots.find((x) => x.id === bot);
              return (
                <li key={bot} className="flex flex-col justify-between gap-4 rounded-2xl border border-line p-5">
                  <div>
                    <p className="font-medium">{b?.name[lang] ?? bot}</p>
                    {b ? <p className="mt-1 text-[0.92rem] text-stone">{b.output[lang]}</p> : null}
                  </div>
                  <Link href={editHref(workspaceId, bot)} data-bot-add={bot} className="btn btn-quiet self-start">
                    {c.add[lang]} <span aria-hidden>→</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function InstallCard({ install, workspaceId, waiting, engine }: { install: InstallView; workspaceId: string; waiting: boolean; engine: boolean }) {
  const { lang } = useLang();
  const at = steps.indexOf(stepOf(install.status));
  const links = botConnections[install.bot];
  return (
    <li data-bot-install={install.bot} data-status={install.status} className="rounded-[1.25rem] border border-line bg-cream p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-[1.15rem] font-medium">{botSetups[install.bot]?.name[lang] ?? install.bot}</h3>
        <span className="rounded-full border border-line px-3 py-1 text-[0.82rem]" data-bot-status>
          {c.status[install.status][lang]}
        </span>
      </div>
      <ol className="mt-5 grid grid-cols-4 gap-2" aria-label={c.title[lang]}>
        {steps.map((s, n) => {
          const state = n < at || (s === "live" && install.status === "live") ? "done" : n === at ? "now" : "later";
          return (
            <li key={s} data-step={s} data-state={state} aria-current={state === "now" ? "step" : undefined} className="grid gap-1.5">
              <span className={`h-1 rounded-full ${state === "done" ? "bg-ink" : state === "now" ? "bg-ink/45" : "bg-line"}`} />
              <span className={`text-[0.8rem] ${state === "later" ? "text-stone" : ""}`}>{c.steps[s][lang]}</span>
            </li>
          );
        })}
      </ol>
      {install.status === "ready" ? (
        <div className="mt-5 grid gap-2 text-[0.92rem]">
          <p>
            <span className="text-stone">{connectionsCopy.simple[lang]}: </span>
            {links.simple.map((l) => l[lang]).join(" · ")}
          </p>
          {links.later.length ? (
            <p>
              <span className="text-stone">{connectionsCopy.later[lang]}: </span>
              {links.later.map((l) => l[lang]).join(" · ")}
            </p>
          ) : null}
          {waiting ? <p className="text-stone">{connectionsCopy.waiting[lang]}</p> : null}
        </div>
      ) : null}
      {install.pending ? <p className="mt-4 text-[0.92rem] text-stone">{c.pending[lang]}</p> : null}
      {install.status === "testing" ? <p className="mt-4 text-[0.92rem] text-stone">{c.run.tryFirst[lang]}</p> : null}
      {install.status === "paused" ? <p className="mt-4 text-[0.92rem] text-stone">{c.run.pausedNote[lang]}</p> : null}
      <div className="mt-5 flex flex-wrap gap-3">
        {install.status !== "setup" ? (
          <Link href={`/workspace/${workspaceId}/bots/${install.bot}`} data-bot-open={install.bot} className="btn btn-solid">
            {c.connect[install.bot][lang]} <span aria-hidden>→</span>
          </Link>
        ) : null}
        {engine && install.bot === "assistant" && (install.status === "testing" || install.status === "live" || install.status === "paused") ? (
          <Link href={`/workspace/${workspaceId}/bots/assistant#inbox`} data-bot-inbox className="btn btn-quiet">
            {c.inbox[lang]} <span aria-hidden>→</span>
          </Link>
        ) : null}
        <Link href={editHref(workspaceId, install.bot)} data-bot-edit={install.bot} className="btn btn-quiet">
          {install.status === "setup" ? c.finish[lang] : c.edit[lang]} <span aria-hidden>→</span>
        </Link>
        {engine && (install.status === "testing" || install.status === "live" || install.status === "paused") ? (
          <RunSwitch workspaceId={workspaceId} bot={install.bot} status={install.status} canStart={!install.pending} />
        ) : null}
      </div>
    </li>
  );
}

/**
 * Put to work / pause / resume: asks the engine through the site (only its answer changes the
 * status). Starting needs the engine to hold the latest setup and the plan to hold the bot.
 */
function RunSwitch({ workspaceId, bot, status, canStart }: { workspaceId: string; bot: BusinessBotId; status: "testing" | "live" | "paused"; canStart: boolean }) {
  const { lang } = useLang();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = status !== "live";
  if (run && !canStart) return null;
  const label = status === "testing" ? c.run.start : status === "live" ? c.run.pause : c.run.resume;
  const press = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/bots/${bot}/state`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ run }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(actionErrors[clientError(res.status === 429 ? "rate_limited" : body?.error)][lang]);
      }
    } catch {
      setError(actionErrors.generic[lang]);
    }
    setBusy(false);
  };
  return (
    <div className="contents">
      <button type="button" onClick={press} disabled={busy} data-bot-run={run ? "start" : "pause"} className={`btn ${run ? "btn-solid" : "btn-quiet"} disabled:opacity-50`}>
        {busy ? c.run.busy[lang] : label[lang]}
      </button>
      {error ? (
        <p role="alert" className="basis-full text-[0.9rem] text-[#9a3b2e]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const noop = () => () => undefined;
function readDevice(): string {
  try {
    return JSON.stringify(savedEach([...businessBotIds]));
  } catch {
    return "{}";
  }
}

/** Setups made on this device before signing in (lib/bots/setup/store.ts), offered to this brand. */
function DeviceSetups({ workspaceId, skip }: { workspaceId: string; skip: BusinessBotId[] }) {
  const { lang } = useLang();
  const router = useRouter();
  const raw = useSyncExternalStore(noop, readDevice, () => "{}");
  const found = useMemo(() => {
    const each = JSON.parse(raw) as Record<string, Record<string, unknown>>;
    return businessBotIds.filter((b) => !skip.includes(b) && Object.keys(each[b] ?? {}).length > 0).map((b) => ({ bot: b, answers: each[b] }));
  }, [raw, skip]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!found.length) return null;
  const add = async () => {
    setBusy(true);
    setFailed(false);
    const r = await saveBots(workspaceId, found as never, lang);
    setBusy(false);
    if (r.ok) router.refresh();
    else setFailed(true);
  };
  return (
    <section data-device-setups className="rounded-[1.25rem] border border-ink/45 bg-beige/60 p-5 sm:p-7">
      <h3 className="text-[1.1rem] font-medium">{c.device.title[lang]}</h3>
      <p className="mt-2 text-ink/80">{c.device.lede[lang]}</p>
      <p className="mt-3">{found.map((f) => botSetups[f.bot]?.name[lang] ?? f.bot).join(", ")}</p>
      {failed ? (
        <p role="alert" className="mt-3 text-[#9a3b2e]">
          {c.device.failed[lang]}
        </p>
      ) : null}
      <button type="button" onClick={add} disabled={busy} className="btn btn-solid mt-5 disabled:opacity-50">
        {c.device.add[lang]}
      </button>
    </section>
  );
}
