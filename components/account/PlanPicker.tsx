"use client";

import { useState, useTransition } from "react";
import { setPlanAction } from "@/app/(account)/workspace/actions";
import { accountCopy, actionErrors, workspaceCopy, type ActionError } from "@/lib/account/copy";
import type { SubscriptionRow } from "@/lib/db/types";
import { bundles, pricePending, type PlanId } from "@/lib/ecosystem/plans";
import { services, type ServiceId } from "@/lib/ecosystem/services";
import { useLang } from "@/lib/i18n/lang";

type Mode = "bundle" | "single" | "custom";

function initial(sub: Pick<SubscriptionRow, "plan_id" | "services"> | null): { mode: Mode; bundle: PlanId; single: ServiceId; custom: ServiceId[] } {
  const base = { mode: "bundle" as Mode, bundle: "growth" as PlanId, single: "sites" as ServiceId, custom: [] as ServiceId[] };
  if (!sub) return base;
  if (sub.plan_id === "custom") return { ...base, mode: "custom", custom: sub.services };
  if (bundles.some((b) => b.id === sub.plan_id)) return { ...base, mode: "bundle", bundle: sub.plan_id };
  return { ...base, mode: "single", single: sub.plan_id as ServiceId };
}

/**
 * Choose what the brand subscribes to: a bundle, one service, or a custom set. Saved as a
 * pending subscription: no price, no charge; billing opens at launch.
 */
export function PlanPicker({ workspaceId, subscription }: { workspaceId: string; subscription: Pick<SubscriptionRow, "plan_id" | "services" | "status"> | null }) {
  const { lang } = useLang();
  const c = workspaceCopy.plan;
  const start = initial(subscription);
  const [mode, setMode] = useState<Mode>(start.mode);
  const [bundle, setBundle] = useState<PlanId>(start.bundle);
  const [single, setSingle] = useState<ServiceId>(start.single);
  const [custom, setCustom] = useState<ServiceId[]>(start.custom);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: true } | { error: ActionError } | null>(null);
  const locked = subscription !== null && subscription.status !== "pending";

  const save = () => {
    const choice = mode === "bundle" ? { kind: "bundle", id: bundle } : mode === "single" ? { kind: "single", id: single } : { kind: "custom", services: custom };
    setResult(null);
    startTransition(async () => {
      const r = await setPlanAction(workspaceId, choice);
      setResult(r.error ? { error: r.error } : { ok: true });
    });
  };

  const modes: { id: Mode; label: typeof c.bundle }[] = [
    { id: "bundle", label: c.bundle },
    { id: "single", label: c.single },
    { id: "custom", label: c.custom },
  ];

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-5">
        <p className="eyebrow">{c.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4">{c.title[lang]}</h2>
        <p className="mt-4 leading-relaxed text-ink/75">{c.lede[lang]}</p>
        <p className="mt-5 inline-flex rounded-full border border-line px-3 py-1 text-[0.8rem] tracking-wide text-stone">{pricePending[lang]}</p>
        {locked ? <p className="mt-5 text-[0.95rem] text-[#9a3b2e]">{actionErrors.not_pending[lang]}</p> : null}
      </div>

      <fieldset disabled={locked || pending} className="grid gap-6 lg:col-span-7">
        <legend className="sr-only">{c.title[lang]}</legend>
        <div role="group" aria-label={c.title[lang]} className="flex flex-wrap gap-2">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`btn py-2.5 ${mode === m.id ? "btn-solid" : "btn-quiet"}`}
            >
              {m.label[lang]}
            </button>
          ))}
        </div>

        {mode === "bundle" ? (
          <ul className="grid gap-3">
            {bundles.map((b) => (
              <li key={b.id}>
                <label className={`flex cursor-pointer gap-4 rounded-[1.1rem] border p-4 sm:p-5 ${bundle === b.id ? "border-ink/60 bg-cream" : "border-line"}`}>
                  <input type="radio" name="plan-bundle" value={b.id} checked={bundle === b.id} onChange={() => setBundle(b.id)} className="mt-1.5 size-4 accent-ink" />
                  <span className="grid gap-1">
                    <span className="font-serif text-[1.35rem] leading-tight">
                      {b.name[lang]}
                      {subscription?.plan_id === b.id ? <span className="ml-2 align-middle font-sans text-[0.75rem] tracking-wide text-stone uppercase">{c.current[lang]}</span> : null}
                    </span>
                    <span className="text-stone">{b.pitch[lang]}</span>
                    <span className="text-[0.88rem] text-ink/75">{b.services.map((id) => services.find((s) => s.id === id)?.name).join(" · ")}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid gap-3">
            {mode === "custom" ? <p className="text-stone">{c.customNote[lang]}</p> : null}
            <ul className="grid gap-3 sm:grid-cols-2">
              {services.map((s) => {
                const on = mode === "single" ? single === s.id : custom.includes(s.id);
                return (
                  <li key={s.id}>
                    <label className={`flex h-full cursor-pointer gap-3 rounded-[1.1rem] border p-4 ${on ? "border-ink/60 bg-cream" : "border-line"}`}>
                      {mode === "single" ? (
                        <input type="radio" name="plan-single" value={s.id} checked={on} onChange={() => setSingle(s.id)} className="mt-1.5 size-4 accent-ink" />
                      ) : (
                        <input
                          type="checkbox"
                          name="plan-custom"
                          value={s.id}
                          checked={on}
                          onChange={(e) => setCustom((list) => (e.target.checked ? [...list, s.id] : list.filter((x) => x !== s.id)))}
                          className="mt-1.5 size-4 accent-ink"
                        />
                      )}
                      <span className="grid gap-1">
                        <span className="flex items-center gap-2 font-serif text-[1.25rem]">
                          <span aria-hidden className="size-2 rounded-full" style={{ background: s.accent.base }} />
                          {s.name}
                        </span>
                        <span className="text-[0.9rem] text-stone">{s.tagline[lang]}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={save} disabled={mode === "custom" && custom.length === 0} className="btn btn-solid disabled:opacity-50">
            {pending ? accountCopy.saving[lang] : c.save[lang]}
          </button>
          <p role="status" aria-live="polite" className="text-[0.95rem]">
            {result && "ok" in result ? c.saved[lang] : result && "error" in result ? <span className="text-[#9a3b2e]">{actionErrors[result.error][lang]}</span> : null}
          </p>
        </div>
      </fieldset>
    </div>
  );
}
