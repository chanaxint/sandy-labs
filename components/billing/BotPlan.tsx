"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { customOfferId, type Limits } from "@/lib/billing/catalog";
import { billingCopy as c, priceLines } from "@/lib/billing/copy";
import type { Standing } from "@/lib/billing/status";
import { actionErrors, clientError } from "@/lib/account/copy";
import { botSetups } from "@/lib/bots/setup";
import type { BusinessBotId } from "@/lib/bots/ids";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";

export type PlanOffer = {
  id: string;
  name: Localized;
  feeling: Localized;
  bots: BusinessBotId[];
  price: { eur: number; try: number } | null;
  limits: Limits;
  forSale: boolean;
};

/**
 * The brand's bot plan on its Bots page: where the subscription really stands (the free trial
 * with its days left, paid with its renewal date, a failed payment, ended), the packages with
 * "Try free for 7 days" (once per person and brand, no card) and "Subscribe" (only when the
 * package has a price and payments are open; until then it says so). Nothing is charged here:
 * the card is entered on iyzico's own form.
 */
export function BotPlan({
  workspaceId,
  standing,
  offerId,
  offers,
  trialAvailable,
  owner,
  notice,
  paidBefore,
}: {
  workspaceId: string;
  standing: Standing;
  offerId: string | null;
  offers: PlanOffer[];
  trialAvailable: boolean;
  owner: boolean;
  notice: "done" | "failed" | "card" | null;
  /** Whether iyzico holds a subscription for this brand (its card and charges can be shown). */
  paidBefore: boolean;
}) {
  const { lang } = useLang();
  const current = offers.find((o) => o.id === offerId) ?? null;
  const currentName = current?.name[lang] ?? (offerId === customOfferId ? c.paid.custom[lang] : "");
  const date = (iso: string | null) => (iso ? new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso)) : "–");
  const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
  const canTrial = standing.kind === "none" && trialAvailable;
  const choosing = standing.kind === "none" || standing.kind === "trial" || standing.kind === "trial_over" || standing.kind === "ended";

  let title = "";
  let lede = "";
  switch (standing.kind) {
    case "none":
      title = c.none.title[lang];
      lede = trialAvailable ? c.none.lede[lang] : `${c.none.ledeNoTrial[lang]} ${c.trialUsed[lang]}`;
      break;
    case "trial":
      title = standing.daysLeft <= 1 ? c.trial.lastDay[lang] : fill(c.trial.title[lang], { n: String(standing.daysLeft) });
      lede = `${fill(c.trial.ends[lang], { offer: currentName, date: date(standing.endsAt) })} ${c.trial.keep[lang]}`;
      break;
    case "trial_over":
      title = c.trialOver.title[lang];
      lede = fill(c.trialOver.lede[lang], { date: date(standing.endedAt) });
      break;
    case "paid":
      title = fill(c.paid.title[lang], { offer: currentName });
      lede = standing.manual
        ? fill(c.paid.manual[lang], { date: date(standing.periodEnd) })
        : standing.status === "pending" || !standing.periodEnd
          ? c.paid.starting[lang]
          : fill(c.paid.next[lang], { date: date(standing.periodEnd) });
      break;
    case "past_due":
      title = c.pastDue.title[lang];
      lede = c.pastDue.lede[lang];
      break;
    case "suspended":
      title = c.suspended.title[lang];
      lede = c.suspended.lede[lang];
      break;
    case "ending":
      title = fill(c.ending.title[lang], { date: date(standing.until) });
      lede = c.ending.lede[lang];
      break;
    case "ended":
      title = c.ended.title[lang];
      lede = c.ended.lede[lang];
      break;
  }
  const anyForSale = offers.some((o) => o.forSale);

  return (
    <section id="plan" aria-labelledby="plan-title" data-bot-plan={standing.kind} className="scroll-mt-28 rounded-[1.5rem] border border-line bg-cream p-5 sm:p-7">
      <p className="eyebrow">{c.eyebrow[lang]}</p>
      <h3 id="plan-title" className="mt-3 text-[1.35rem] font-medium">
        {title}
      </h3>
      <p className="mt-2 max-w-[46rem] leading-relaxed text-ink/80">{lede}</p>
      {notice ? (
        <p role="status" data-billing-notice={notice} className={`mt-4 max-w-[46rem] ${notice === "failed" ? "text-[#9a3b2e]" : ""}`}>
          {notice === "done" ? c.done[lang] : notice === "card" ? c.cardBack[lang] : c.failed[lang]}
        </p>
      ) : null}

      {(standing.kind === "paid" || standing.kind === "past_due") && paidBefore ? (
        owner ? (
          <Link href={`/workspace/${workspaceId}/bots/card`} data-change-card className={`btn ${standing.kind === "past_due" ? "btn-solid" : "btn-quiet"} mt-5`}>
            {c.card.change[lang]} <span aria-hidden>→</span>
          </Link>
        ) : standing.kind === "past_due" ? (
          <p className="mt-4 text-[0.92rem] text-stone">{c.card.ownerOnly[lang]}</p>
        ) : null
      ) : null}
      {standing.kind === "paid" && !standing.manual ? <Cancel workspaceId={workspaceId} owner={owner} /> : null}
      {standing.kind === "suspended" ? (
        <Link href="/contact?topic=flow" className="btn btn-quiet mt-5">
          {c.contact[lang]} <span aria-hidden>→</span>
        </Link>
      ) : null}
      {paidBefore ? <History workspaceId={workspaceId} /> : null}

      {choosing ? (
        <>
          <ul className="mt-6 grid gap-3 md:grid-cols-3">
            {offers.map((o) => (
              <OfferCard key={o.id} offer={o} workspaceId={workspaceId} current={o.id === offerId && standing.kind === "trial"} canTrial={canTrial} />
            ))}
          </ul>
          {!anyForSale ? (
            <p data-payments-closed className="mt-4 max-w-[46rem] text-[0.92rem] text-stone">
              {c.notOpen[lang]}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function OfferCard({ offer, workspaceId, current, canTrial }: { offer: PlanOffer; workspaceId: string; current: boolean; canTrial: boolean }) {
  const { lang } = useLang();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Shown once it can be bought: until payments open the price may still change.
  const price = offer.price && offer.forSale ? priceLines(offer.price, lang) : null;
  const trial = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/trial`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ offer: offer.id }) });
      if (res.ok) {
        router.refresh();
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(actionErrors[clientError(res.status === 429 ? "rate_limited" : body?.error)][lang]);
    } catch {
      setError(actionErrors.generic[lang]);
    }
    setBusy(false);
  };
  return (
    <li data-offer={offer.id} data-current={current || undefined} className={`flex flex-col gap-4 rounded-2xl border bg-white/40 p-5 ${current ? "border-ink" : "border-line"}`}>
      <div>
        {current ? <p className="text-[0.78rem] tracking-[0.12em] text-stone uppercase">{c.current[lang]}</p> : null}
        <p className="text-[1.1rem] font-medium">{offer.name[lang]}</p>
        <p className="mt-1 text-[0.92rem] text-ink/75">{offer.feeling[lang]}</p>
      </div>
      <p className="text-[0.9rem] text-stone">{offer.bots.map((b) => botSetups[b]?.name[lang] ?? b).join(" · ")}</p>
      <ul className="text-[0.9rem] text-ink/75" data-offer-limits>
        {offer.limits.documents > 0 ? <li>{c.limits.documents[lang].replace("{n}", count(offer.limits.documents, lang))}</li> : null}
        {offer.limits.chatReplies > 0 ? <li>{c.limits.chatReplies[lang].replace("{n}", count(offer.limits.chatReplies, lang))}</li> : null}
      </ul>
      {price ? (
        <div data-offer-price>
          <p className="font-medium">{price.list}</p>
          <p className="text-[0.85rem] text-stone">{price.charged}</p>
        </div>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2">
        {canTrial ? (
          <button type="button" onClick={trial} disabled={busy} data-start-trial={offer.id} className="btn btn-solid disabled:opacity-50">
            {c.startTrial[lang]}
          </button>
        ) : null}
        {offer.forSale ? (
          <Link href={`/workspace/${workspaceId}/bots/subscribe?offer=${offer.id}`} data-subscribe={offer.id} className={`btn ${canTrial ? "btn-quiet" : "btn-solid"}`}>
            {c.subscribe[lang]}
          </Link>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-[0.9rem] text-[#9a3b2e]">
          {error}
        </p>
      ) : null}
    </li>
  );
}

function count(n: number, lang: "en" | "tr") {
  return new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB").format(n);
}

function Cancel({ workspaceId, owner }: { workspaceId: string; owner: boolean }) {
  const { lang } = useLang();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!owner) return <p className="mt-4 text-[0.92rem] text-stone">{c.paid.ownerOnly[lang]}</p>;
  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/cancel`, { method: "POST" });
      if (res.ok) {
        router.refresh();
        setAsking(false);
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
    <div className="mt-5 grid gap-3">
      {asking ? (
        <div role="alertdialog" aria-labelledby="cancel-q" className="grid max-w-[40rem] gap-3 rounded-2xl border border-line p-4">
          <p id="cancel-q">{c.paid.cancelConfirm[lang]}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={cancel} disabled={busy} className="btn btn-solid disabled:opacity-50">
              {c.paid.cancelYes[lang]}
            </button>
            <button type="button" onClick={() => setAsking(false)} className="btn btn-quiet">
              {c.paid.cancelNo[lang]}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="text-link justify-self-start text-[0.95rem]">
          {c.paid.cancel[lang]}
        </button>
      )}
      {error ? (
        <p role="alert" className="text-[0.9rem] text-[#9a3b2e]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type Charge = { from: string | null; to: string | null; amount: number | null; currency: string | null; status: "paid" | "failed" | "waiting" | "other" };

/** The charges as iyzico lists them, read only when opened (nothing about them is stored here). */
function History({ workspaceId }: { workspaceId: string }) {
  const { lang } = useLang();
  const [state, setState] = useState<"idle" | "loading" | "failed" | Charge[]>("idle");
  const locale = lang === "tr" ? "tr-TR" : "en-GB";
  const day = (iso: string | null) => (iso ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "–");
  const money = (ch: Charge) =>
    ch.amount === null ? "–" : ch.currency ? new Intl.NumberFormat(locale, { style: "currency", currency: ch.currency }).format(ch.amount) : String(ch.amount);
  const label = { paid: c.history.paid, failed: c.history.failedCharge, waiting: c.history.waiting, other: c.history.other };
  const load = async () => {
    if (state !== "idle" && state !== "failed") return;
    setState("loading");
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/billing/history`, { cache: "no-store" });
      const body = (await res.json().catch(() => null)) as { charges?: Charge[] } | null;
      setState(res.ok && Array.isArray(body?.charges) ? body.charges : "failed");
    } catch {
      setState("failed");
    }
  };
  return (
    <details data-billing-history className="mt-6 max-w-[46rem]" onToggle={(e) => (e.currentTarget.open ? void load() : undefined)}>
      <summary className="cursor-pointer text-[0.95rem]">{c.history.title[lang]}</summary>
      <div className="mt-3 text-[0.92rem]" aria-live="polite">
        {state === "loading" || state === "idle" ? <p className="text-stone">{c.history.loading[lang]}</p> : null}
        {state === "failed" ? <p className="text-[#9a3b2e]">{c.history.failed[lang]}</p> : null}
        {Array.isArray(state) && state.length === 0 ? <p className="text-stone">{c.history.empty[lang]}</p> : null}
        {Array.isArray(state) && state.length > 0 ? (
          <>
            <table className="w-full border-collapse text-left">
              <thead className="text-stone">
                <tr>
                  <th scope="col" className="py-1.5 pr-3 font-normal">{c.history.period[lang]}</th>
                  <th scope="col" className="py-1.5 pr-3 font-normal">{c.history.amount[lang]}</th>
                  <th scope="col" className="py-1.5 font-normal">{c.history.status[lang]}</th>
                </tr>
              </thead>
              <tbody>
                {state.map((ch, i) => (
                  <tr key={i} data-charge={ch.status} className="border-t border-line">
                    <td className="py-2 pr-3">
                      {day(ch.from)} – {day(ch.to)}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{money(ch)}</td>
                    <td className={`py-2 whitespace-nowrap ${ch.status === "failed" ? "text-[#9a3b2e]" : ""}`}>{label[ch.status][lang]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}
      </div>
    </details>
  );
}
