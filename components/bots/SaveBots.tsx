"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { myBrands, newBrand, saveBots, type MyBrand, type SavedBotResult } from "@/lib/bots/account";
import { saveBotsCopy as c } from "@/lib/bots/accountCopy";
import { split } from "@/lib/bots/setup/combine";
import { botSetups } from "@/lib/bots/setup";
import type { Answers } from "@/lib/bots/setup/types";
import { useLang } from "@/lib/i18n/lang";

const button =
  "rounded-full bg-ink px-7 py-4 text-[1.05rem] font-medium text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-50";
const quiet = "rounded-full border border-line px-5 py-3 text-[0.98rem] transition-colors hover:border-ink";

/**
 * The end of a bot setup once accounts are connected (docs/business-bots-platform.md, "How a
 * customer gets a bot"): signed out, an account first (this page comes back, the answers wait
 * on the device); signed in, the brand it is for (one of theirs, or a new one with the
 * business's name), then each bot's answers go to that brand's workspace, checked again on the
 * server. What is still missing is said per bot; the bots then wait there for the bot engine.
 */
export function SaveBots({ bots, answers, sector, to, back }: { bots: string[]; answers: Answers; sector: string | null; to?: string; back: string }) {
  const { lang } = useLang();
  const name = typeof answers.name === "string" ? answers.name.trim() : "";
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [brands, setBrands] = useState<MyBrand[] | null>(null);
  const [choice, setChoice] = useState<string>("new");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; name: string; bots: SavedBotResult[] } | null>(null);

  useEffect(() => {
    let live = true;
    myBrands().then((r) => {
      if (!live) return;
      if (!r.ok) {
        setSignedIn(false);
        return;
      }
      setSignedIn(true);
      setBrands(r.workspaces);
      const same = r.workspaces.find((w) => w.id === to) ?? r.workspaces.find((w) => (w.name ?? "").trim().toLowerCase() === name.toLowerCase());
      setChoice(same?.id ?? (name ? "new" : (r.workspaces[0]?.id ?? "new")));
    });
    return () => {
      live = false;
    };
  }, [to, name]);

  const save = async () => {
    setBusy(true);
    setError(null);
    let id = choice;
    let brandName = brands?.find((b) => b.id === choice)?.name ?? name;
    if (choice === "new") {
      const made = await newBrand(name, sector);
      if (!made.ok) {
        setBusy(false);
        setError(made.error);
        return;
      }
      id = made.id;
      brandName = name;
      // Made once: a retry after a failed save goes to this brand, not another new one.
      setBrands((b) => [...(b ?? []), { id: made.id, name }]);
      setChoice(made.id);
    }
    const each = split(bots, answers);
    const r = await saveBots(
      id,
      bots.map((bot) => ({ bot, answers: each[bot] ?? {} })),
      lang,
    );
    setBusy(false);
    if (!r.ok) setError(r.error);
    else setDone({ id, name: brandName || c.unnamed[lang], bots: r.bots });
  };

  const next = encodeURIComponent(back);
  if (signedIn === null) return <div data-save-bots="loading" className="mt-8 min-h-24" />;

  if (!signedIn) {
    return (
      <div data-save-bots="signed-out" className="mt-6">
        <p className="max-w-[34rem] text-[1.05rem] leading-relaxed text-ink/75">{c.signedOut[lang]}</p>
        <p className="mt-6 flex flex-wrap gap-3">
          <a href={`/auth/sign-up?next=${next}`} className={button}>
            {c.signUp[lang]}
          </a>
          <a href={`/auth/sign-in?next=${next}`} className={quiet}>
            {c.signIn[lang]}
          </a>
        </p>
      </div>
    );
  }

  if (done) {
    const short = done.bots.filter((b) => !b.complete);
    return (
      <div data-save-bots="saved" className="mt-6">
        <p className="text-[1.1rem]">{c.saved[lang].replace("{name}", done.name)}</p>
        {short.length ? (
          <ul className="mt-3 grid gap-1 text-stone">
            {short.map((b) => (
              <li key={b.bot} data-save-missing={b.bot}>
                {c.missing[lang].replace("{bot}", botSetups[b.bot]?.name[lang] ?? b.bot)}
              </li>
            ))}
          </ul>
        ) : null}
        <Link href={`/workspace/${done.id}/bots`} className={`${button} mt-7 inline-block`}>
          {c.open[lang]} →
        </Link>
      </div>
    );
  }

  return (
    <div data-save-bots="signed-in" className="mt-6">
      <fieldset>
        <legend className="text-[1.05rem] text-ink/75">{c.pick[lang]}</legend>
        <div className="mt-3 grid max-w-[34rem] gap-2">
          {(brands ?? []).map((b) => (
            <Brand key={b.id} id={b.id} label={b.name ?? c.unnamed[lang]} checked={choice === b.id} onPick={setChoice} />
          ))}
          {name ? <Brand id="new" label={c.newBrand[lang].replace("{name}", name)} checked={choice === "new"} onPick={setChoice} /> : null}
        </div>
      </fieldset>
      <p role="alert" aria-live="polite" className="setup-error mt-3 min-h-[1.5rem] text-[0.98rem] text-[#c2410c]">
        {error ? (error === "rate_limited" ? c.rateLimited[lang] : c.failed[lang]) : null}
      </p>
      <button type="button" data-save-bots-go onClick={save} disabled={busy || (choice === "new" && !name)} className={`${button} mt-2`}>
        {busy ? c.saving[lang] : c.save[lang]}
      </button>
    </div>
  );
}

function Brand({ id, label, checked, onPick }: { id: string; label: string; checked: boolean; onPick: (id: string) => void }) {
  return (
    <label className={`setup-option flex cursor-pointer items-center gap-3 rounded-2xl border px-5 py-3.5 ${checked ? "border-ink" : "border-line"}`} data-checked={checked || undefined}>
      <input type="radio" name="save-brand" value={id} checked={checked} onChange={() => onPick(id)} className="accent-[var(--accent)]" />
      <span>{label}</span>
    </label>
  );
}
