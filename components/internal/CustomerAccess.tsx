"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { customOfferId, offers } from "@/lib/billing/catalog";
import { botSetups } from "@/lib/bots/setup";
import { businessBotIds, type BusinessBotId } from "@/lib/bots/ids";
import { accessOf, customersCopy as c, monthsAhead, offerFor, type BrandAccess } from "@/lib/internal/customers";
import { useLang } from "@/lib/i18n/lang";

/**
 * The manager's Customers page (migration 0014): every brand, where its bots stand, and the
 * bots opened by hand until a day once the customer has paid by transfer. `preview`: the
 * Studio's made-up brands, nothing sent.
 */
export function CustomerAccess({ brands, preview }: { brands: BrandAccess[]; preview?: boolean }) {
  const { lang } = useLang();
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr-TR");
    if (!needle) return brands;
    return brands.filter((b) => `${b.brand_name ?? ""} ${b.owner_email ?? ""} ${b.sector ?? ""}`.toLocaleLowerCase("tr-TR").includes(needle));
  }, [brands, q]);

  return (
    <div className="mx-auto w-full max-w-[56rem] px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:mx-0 lg:px-0" data-customers>
      <h1 className="text-[clamp(1.6rem,6vw,2.2rem)] leading-tight font-medium">{c.title[lang]}</h1>
      <p className="mt-3 max-w-[42rem] leading-relaxed text-ink/80">{c.lede[lang]}</p>
      {brands.length ? (
        <label className="mt-6 grid max-w-[24rem] gap-1 text-[0.92rem]">
          <span>{c.search[lang]}</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="field" autoComplete="off" />
        </label>
      ) : null}
      {!brands.length ? <p className="mt-8 text-stone">{c.empty[lang]}</p> : !shown.length ? <p className="mt-6 text-stone">{c.noMatch[lang]}</p> : null}
      <ul className="mt-6 grid gap-3">
        {shown.map((b) => (
          <Brand key={b.workspace_id} brand={b} preview={preview} />
        ))}
      </ul>
    </div>
  );
}

const day = (iso: string | null, lang: "tr" | "en") =>
  iso ? new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date(iso)) : "–";
const botName = (b: string, lang: "tr" | "en") => botSetups[b]?.name[lang] ?? b;

function Brand({ brand: b, preview }: { brand: BrandAccess; preview?: boolean }) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const a = accessOf(b);
  const tone = a.kind === "manual" || a.kind === "iyzico" || a.kind === "trial" ? "bg-[#2f6b4f]" : a.kind === "none" ? "bg-line" : "bg-[#b0642a]";
  return (
    <li className="rounded-2xl border border-line bg-cream p-4 sm:p-5" data-customer={b.brand_name ?? b.workspace_id} data-access={a.kind}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[1.15rem] font-medium">{b.brand_name ?? c.unnamed[lang]}</h2>
          <p className="text-[0.9rem] text-stone">{[b.owner_email, b.sector].filter(Boolean).join(" · ")}</p>
        </div>
        {a.kind !== "iyzico" ? (
          <button type="button" className="btn btn-quiet min-h-10" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-customer-open>
            {open ? c.close[lang] : a.kind === "manual" ? c.extend[lang] : c.open[lang]}
          </button>
        ) : null}
      </div>
      <p className="mt-3 flex items-center gap-2 text-[0.95rem]">
        <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${tone}`} aria-hidden />
        <span data-access-line>{c.kinds[a.kind][lang].replace("{date}", day(a.until, lang))}</span>
      </p>
      {b.bots?.length && a.kind !== "none" && a.kind !== "stopped" && a.kind !== "trial_over" ? (
        <p className="mt-1 text-[0.88rem] text-stone">{b.bots.map((x) => botName(x, lang)).join(", ")}</p>
      ) : null}
      <p className="mt-1 text-[0.88rem] text-stone">
        {c.setUp[lang]}: {b.installs.length ? b.installs.map((x) => botName(x, lang)).join(", ") : c.noneSetUp[lang]}
      </p>
      {b.note && a.kind === "manual" ? <p className="mt-1 text-[0.88rem] text-stone">{b.note}</p> : null}
      {a.kind === "iyzico" ? <p className="mt-2 text-[0.88rem] text-stone">{c.iyzicoNote[lang]}</p> : null}
      {open ? <Grant brand={b} manual={a.kind === "manual"} preview={preview} /> : null}
    </li>
  );
}

function Grant({ brand: b, manual, preview }: { brand: BrandAccess; manual: boolean; preview?: boolean }) {
  const { lang } = useLang();
  const router = useRouter();
  // Start from what they have, else what they set up, else nothing.
  const start = (manual && b.bots?.length ? b.bots : b.installs).filter((x): x is BusinessBotId => (businessBotIds as readonly string[]).includes(x));
  const [bots, setBots] = useState<BusinessBotId[]>(start);
  // Extending runs on from the paid day; anything else from today.
  const [from] = useState(() => (manual && b.current_period_end && Date.parse(b.current_period_end) > Date.now() ? new Date(b.current_period_end) : new Date()));
  const [until, setUntil] = useState(() => monthsAhead(1, from));
  const [note, setNote] = useState(manual ? (b.note ?? "") : "");
  const [state, setState] = useState<"idle" | "busy" | "saved" | "ended" | "invalid" | "iyzico" | "generic" | "pick">("idle");
  const offer = offerFor(bots);
  const today = monthsAhead(0);

  const send = async (method: "POST" | "DELETE", body: unknown) => {
    if (preview) return { ok: true, error: undefined };
    try {
      const res = await fetch("/api/internal/customers", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const got = (await res.json().catch(() => null)) as { error?: string } | null;
      return { ok: res.ok, error: got?.error };
    } catch {
      return { ok: false, error: "generic" };
    }
  };
  const save = async () => {
    if (!bots.length) return setState("pick");
    setState("busy");
    const got = await send("POST", { workspace_id: b.workspace_id, bots, until, note: note.trim() || undefined });
    if (!got.ok) return setState(got.error === "iyzico" ? "iyzico" : got.error === "invalid" ? "invalid" : "generic");
    setState("saved");
    router.refresh();
  };
  const endNow = async () => {
    if (!window.confirm(c.endConfirm[lang])) return;
    setState("busy");
    const got = await send("DELETE", { workspace_id: b.workspace_id });
    if (!got.ok) return setState("generic");
    setState("ended");
    router.refresh();
  };
  const toggle = (id: BusinessBotId) => setBots((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : businessBotIds.filter((x) => x === id || cur.includes(x))));

  return (
    <form
      className="mt-4 grid gap-4 border-t border-line pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      data-customer-grant
    >
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-[0.92rem]">{c.packages[lang]}</legend>
        <div className="flex flex-wrap gap-2">
          {offers.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={offer === o.id}
              onClick={() => setBots([...o.bots])}
              className={`min-h-10 rounded-full border px-3.5 text-[0.9rem] ${offer === o.id ? "border-ink bg-ink text-cream" : "border-line hover:border-ink/40"}`}
              data-grant-package={o.id}
            >
              {o.name[lang]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-[0.92rem]">{c.bots[lang]}</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {businessBotIds.map((id) => (
            <label key={id} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-line px-3 text-[0.92rem] has-[:checked]:border-ink/60">
              <input type="checkbox" checked={bots.includes(id)} onChange={() => toggle(id)} className="h-4 w-4 accent-[#14212b]" data-grant-bot={id} />
              {botName(id, lang)}
            </label>
          ))}
        </div>
        {bots.length && offer === customOfferId ? <p className="text-[0.85rem] text-stone">{c.custom[lang]}</p> : null}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
        <label className="grid gap-1 text-[0.92rem]">
          <span>{c.until[lang]}</span>
          <input type="date" required min={today} value={until} onChange={(e) => setUntil(e.target.value)} className="field" data-grant-until />
        </label>
        <div className="flex flex-wrap gap-2">
          {[1, 3, 6, 12].map((n) => (
            <button key={n} type="button" onClick={() => setUntil(monthsAhead(n, from))} className="min-h-10 rounded-full border border-line px-3 text-[0.88rem] hover:border-ink/40">
              {c.months[lang].replace("{n}", String(n))}
            </button>
          ))}
        </div>
      </div>
      <label className="grid gap-1 text-[0.92rem]">
        <span>{c.note[lang]}</span>
        <input maxLength={100} value={note} onChange={(e) => setNote(e.target.value)} className="field" autoComplete="off" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={state === "busy"} className="btn btn-solid disabled:opacity-50" data-grant-save>
          {c.save[lang]}
        </button>
        {manual ? (
          <button type="button" disabled={state === "busy"} onClick={() => void endNow()} className="btn btn-quiet disabled:opacity-50" data-grant-end>
            {c.end[lang]}
          </button>
        ) : null}
      </div>
      {state === "saved" || state === "ended" ? (
        <p role="status" className="text-[0.92rem]" data-grant-done>
          {state === "saved" ? c.saved[lang] : c.ended[lang]}
        </p>
      ) : state === "pick" || state === "invalid" || state === "iyzico" || state === "generic" ? (
        <p role="alert" className="text-[0.92rem] text-[#9a3b2e]">
          {state === "pick" ? c.pickBot[lang] : c.errors[state][lang]}
        </p>
      ) : null}
    </form>
  );
}
