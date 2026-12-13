"use client";

import { Check, Minus, Plus, X } from "lucide-react";
import type { CSSProperties } from "react";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";
import { days, type Answer, type Answers, type Day, type FaqRow, type Hours, type Option, type PriceRow, type Question } from "@/lib/bots/setup/types";
import { clean, inputModeFor } from "@/lib/bots/setup/validate";

/** The inputs of the setup flow, one per question kind (components/bots/SetupFlow.tsx). */

const t = {
  other: { en: "Something else", tr: "Başka bir şey" },
  otherPlaceholder: { en: "Write it here", tr: "Buraya yazın" },
  closed: { en: "Closed", tr: "Kapalı" },
  open: { en: "Open", tr: "Açık" },
  presets: { en: "Quick start", tr: "Hızlı seçim" },
  weekdays: { en: "Weekdays 09–18", tr: "Hafta içi 09–18" },
  monSat: { en: "Mon–Sat 10–20", tr: "Pzt–Cmt 10–20" },
  everyDay: { en: "Every day 10–22", tr: "Her gün 10–22" },
  service: { en: "Service or product", tr: "Hizmet veya ürün" },
  duration: { en: "Duration", tr: "Süre" },
  price: { en: "Price", tr: "Fiyat" },
  addRow: { en: "Add another", tr: "Bir tane daha ekle" },
  remove: { en: "Remove", tr: "Kaldır" },
  question: { en: "Question", tr: "Soru" },
  answer: { en: "Your answer", tr: "Cevabınız" },
  ownQuestion: { en: "Add your own question", tr: "Kendi sorunuzu ekleyin" },
  soon: { en: "Soon", tr: "Yakında" },
  from: { en: "from", tr: "açılış" },
  to: { en: "to", tr: "kapanış" },
} satisfies Record<string, Localized>;

const dayName: Record<Day, Localized> = {
  mon: { en: "Monday", tr: "Pazartesi" },
  tue: { en: "Tuesday", tr: "Salı" },
  wed: { en: "Wednesday", tr: "Çarşamba" },
  thu: { en: "Thursday", tr: "Perşembe" },
  fri: { en: "Friday", tr: "Cuma" },
  sat: { en: "Saturday", tr: "Cumartesi" },
  sun: { en: "Sunday", tr: "Pazar" },
};

const field =
  "w-full rounded-2xl border border-line bg-white px-4 py-3.5 text-[1.05rem] text-ink placeholder:text-stone/60 focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40";
const ghostButton =
  "inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-[0.95rem] text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

export function emptyHours(): Hours {
  return Object.fromEntries(days.map((d) => [d, { open: false, from: "09:00", to: "18:00" }])) as Hours;
}

export function initialAnswer(q: Question): Answer | undefined {
  if (q.kind === "multi") return q.defaults ?? [];
  if (q.kind === "number") return q.initial;
  if (q.kind === "hours") return emptyHours();
  if (q.kind === "priceList") return [{ name: "", duration: "", price: "" }];
  if (q.kind === "list") return [""];
  if (q.kind === "faq") return [];
  return undefined;
}

type FieldProps = {
  q: Question;
  value: Answer | undefined;
  answers: Answers;
  onChange: (v: Answer) => void;
  /** A single choice was made: the flow moves on by itself. */
  onPicked: () => void;
  onEnter: () => void;
};

export function SetupField(p: FieldProps) {
  switch (p.q.kind) {
    case "text":
      return <TextField {...p} />;
    case "longText":
      return <LongText {...p} />;
    case "choice":
      return <Choice {...p} />;
    case "multi":
      return <Multi {...p} />;
    case "number":
      return <NumberField {...p} />;
    case "hours":
      return <HoursField {...p} />;
    case "priceList":
      return <PriceList {...p} />;
    case "faq":
      return <Faq {...p} />;
    case "list":
      return <List {...p} />;
  }
}

function TextField({ q, value, onChange, onEnter }: FieldProps) {
  const { lang } = useLang();
  if (q.kind !== "text") return null;
  return (
    <input
      data-autofocus
      aria-labelledby="setup-question"
      type={q.input ?? "text"}
      inputMode={inputModeFor(q.check) ?? (q.input === "tel" ? "tel" : q.input === "url" ? "url" : undefined)}
      autoComplete="off"
      className={`${field} py-4 text-[1.2rem]`}
      placeholder={q.placeholder?.[lang]}
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onChange(clean(q.check, e.target.value))}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onEnter();
        }
      }}
    />
  );
}

function LongText({ q, value, onChange }: FieldProps) {
  const { lang } = useLang();
  if (q.kind !== "longText") return null;
  return (
    <textarea
      data-autofocus
      aria-labelledby="setup-question"
      rows={5}
      className={`${field} resize-y`}
      placeholder={q.placeholder?.[lang]}
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** A card to tap: a radio (one answer) or a checkbox (several). */
function OptionCard({
  option,
  index = 0,
  type,
  name,
  checked,
  onSelect,
  onPick,
}: {
  option: Option;
  /** Its place in the list: the cards come in one after another (CSS `pick-in`). */
  index?: number;
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onSelect: () => void;
  /** A click or tap on a radio (arrow keys only select): the flow moves on. */
  onPick?: () => void;
}) {
  const { lang } = useLang();
  return (
    <label
      data-checked={checked || undefined}
      style={{ "--i": index } as CSSProperties}
      className={`setup-option pick-in group relative flex cursor-pointer flex-col gap-1 rounded-2xl border px-5 py-4 transition-[color,background-color,border-color,transform] duration-200 active:scale-[0.98] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)] ${
        option.soon
          ? "cursor-not-allowed border-line bg-transparent text-stone"
          : checked
            ? "border-ink bg-ink text-ivory"
            : "border-line bg-white hover:border-ink/40"
      }`}
    >
      <input
        type={type}
        name={name}
        className="sr-only"
        checked={checked}
        disabled={option.soon}
        onChange={onSelect}
        onClick={onPick}
      />
      <span className="flex items-center justify-between gap-3 text-[1.08rem] font-medium">
        {option.label[lang]}
        {option.soon ? (
          <span className="rounded-full border border-line px-2.5 py-0.5 text-[0.75rem] font-normal">{t.soon[lang]}</span>
        ) : (
          <span
            aria-hidden
            className={`setup-tick grid size-6 shrink-0 place-items-center rounded-full border transition-colors ${
              checked ? "border-ivory bg-ivory text-ink" : "border-ink/25"
            }`}
          >
            {checked ? <Check className="size-3.5" strokeWidth={3} /> : null}
          </span>
        )}
      </span>
      {option.hint ? <span className={`text-[0.92rem] ${checked ? "text-ivory/75" : "text-stone"}`}>{option.hint[lang]}</span> : null}
      {option.sample ? (
        <span
          className={`mt-2 max-w-[22rem] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[0.95rem] leading-snug ${
            checked ? "bg-ivory/12 text-ivory" : "bg-[var(--accent-soft)] text-ink"
          }`}
        >
          {option.sample[lang]}
        </span>
      ) : null}
    </label>
  );
}

function Choice({ q, value, onChange, onPicked }: FieldProps) {
  const { lang } = useLang();
  if (q.kind !== "choice") return null;
  const v = typeof value === "string" ? value : "";
  const known = q.options.some((o) => o.id === v);
  const otherOn = q.other && v !== "" && !known;
  return (
    <div role="radiogroup" aria-labelledby="setup-question" className={`grid gap-2.5 ${q.options.length > 3 ? "sm:grid-cols-2" : ""}`}>
      {q.options.map((o, i) => (
        <OptionCard
          key={o.id}
          option={o}
          index={i}
          type="radio"
          name={q.id}
          checked={v === o.id}
          onSelect={() => onChange(o.id)}
          onPick={onPicked}
        />
      ))}
      {q.other ? (
        <div
          className={`pick-in rounded-2xl border px-5 py-4 sm:col-span-2 ${otherOn ? "border-ink bg-white" : "border-dashed border-line"}`}
          style={{ "--i": q.options.length } as CSSProperties}
        >
          <label htmlFor={`${q.id}-other`} className="mb-2 block text-[0.95rem] text-stone">
            {t.other[lang]}
          </label>
          <input
            id={`${q.id}-other`}
            className="w-full bg-transparent text-[1.05rem] text-ink placeholder:text-stone/50 focus:outline-none"
            placeholder={t.otherPlaceholder[lang]}
            value={otherOn ? v : ""}
            onChange={(e) => onChange(e.target.value === "" ? "" : e.target.value)}
          />
        </div>
      ) : null}
    </div>
  );
}

function Multi({ q, value, onChange }: FieldProps) {
  if (q.kind !== "multi") return null;
  const v = Array.isArray(value) ? (value as string[]) : [];
  return (
    <div role="group" aria-labelledby="setup-question" className="grid gap-2.5">
      {q.options.map((o, i) => (
        <OptionCard
          key={o.id}
          option={o}
          index={i}
          type="checkbox"
          name={q.id}
          checked={v.includes(o.id)}
          onSelect={() => onChange(v.includes(o.id) ? v.filter((x) => x !== o.id) : [...v, o.id])}
        />
      ))}
    </div>
  );
}

function NumberField({ q, value, onChange }: FieldProps) {
  const { lang } = useLang();
  if (q.kind !== "number") return null;
  const n = typeof value === "number" ? value : q.initial;
  const set = (x: number) => onChange(Math.min(q.max, Math.max(q.min, x)));
  return (
    <div className="flex items-center justify-center gap-6 py-6">
      <button type="button" className={`${ghostButton} size-14 justify-center p-0`} aria-label="−" onClick={() => set(n - q.step)}>
        <Minus className="size-5" />
      </button>
      <label className="flex flex-col items-center">
        <input
          data-autofocus
          aria-labelledby="setup-question"
          type="number"
          inputMode="numeric"
          min={q.min}
          max={q.max}
          step={q.step}
          value={n}
          onChange={(e) => set(Number(e.target.value))}
          className="w-[5ch] bg-transparent text-center font-serif text-[4.5rem] leading-none text-ink tabular-nums focus:outline-none"
        />
        <span className="text-stone">{q.unit[lang]}</span>
      </label>
      <button type="button" className={`${ghostButton} size-14 justify-center p-0`} aria-label="+" onClick={() => set(n + q.step)}>
        <Plus className="size-5" />
      </button>
    </div>
  );
}

function HoursField({ value, onChange }: FieldProps) {
  const { lang } = useLang();
  const h = (value as Hours) ?? emptyHours();
  const preset = (open: Day[], from: string, to: string) =>
    onChange(Object.fromEntries(days.map((d) => [d, { open: open.includes(d), from, to }])) as Hours);
  const set = (d: Day, patch: Partial<Hours[Day]>) => onChange({ ...h, [d]: { ...h[d], ...patch } });
  return (
    <div>
      <p className="mb-2 text-[0.9rem] text-stone">{t.presets[lang]}</p>
      <div className="mb-5 flex flex-wrap gap-2">
        <button type="button" className={ghostButton} onClick={() => preset(["mon", "tue", "wed", "thu", "fri"], "09:00", "18:00")}>
          {t.weekdays[lang]}
        </button>
        <button type="button" className={ghostButton} onClick={() => preset(["mon", "tue", "wed", "thu", "fri", "sat"], "10:00", "20:00")}>
          {t.monSat[lang]}
        </button>
        <button type="button" className={ghostButton} onClick={() => preset([...days], "10:00", "22:00")}>
          {t.everyDay[lang]}
        </button>
      </div>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
        {days.map((d) => (
          <li key={d} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <span className="w-[7.5rem] text-[1rem]">{dayName[d][lang]}</span>
            <button
              type="button"
              role="switch"
              aria-checked={h[d].open}
              aria-label={`${dayName[d][lang]}: ${h[d].open ? t.open[lang] : t.closed[lang]}`}
              onClick={() => set(d, { open: !h[d].open })}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                h[d].open ? "bg-[var(--accent)]" : "bg-ink/15"
              }`}
            >
              <span
                className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform ${h[d].open ? "translate-x-5" : ""}`}
              />
            </button>
            {h[d].open ? (
              <span className="ml-auto flex items-center gap-2 text-[0.98rem]">
                <input
                  type="time"
                  aria-label={`${dayName[d][lang]} ${t.from[lang]}`}
                  className="rounded-lg border border-line px-2 py-1.5 tabular-nums"
                  value={h[d].from}
                  onChange={(e) => set(d, { from: e.target.value })}
                />
                <span aria-hidden>–</span>
                <input
                  type="time"
                  aria-label={`${dayName[d][lang]} ${t.to[lang]}`}
                  className="rounded-lg border border-line px-2 py-1.5 tabular-nums"
                  value={h[d].to}
                  onChange={(e) => set(d, { to: e.target.value })}
                />
              </span>
            ) : (
              <span className="ml-auto text-stone">{t.closed[lang]}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-10 shrink-0 place-items-center rounded-full text-stone transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
    >
      <X className="size-4" />
    </button>
  );
}

function PriceList({ q, value, onChange }: FieldProps) {
  const { lang } = useLang();
  const middle = q.kind === "priceList" && q.middle ? q.middle[lang] : lang === "tr" ? "Süre" : "Time";
  const rows = (value as PriceRow[]) ?? [];
  const set = (i: number, patch: Partial<PriceRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="grid gap-2.5">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 rounded-2xl border border-line bg-white p-3 sm:grid-cols-[1fr_6.5rem_8rem_auto]">
          <input
            data-autofocus={i === 0 ? true : undefined}
            aria-label={`${t.service[lang]} ${i + 1}`}
            className="order-1 min-w-0 rounded-xl px-2 py-2 text-[1.02rem] placeholder:text-stone/55 focus:bg-ivory focus:outline-none"
            placeholder={t.service[lang]}
            value={r.name}
            onChange={(e) => set(i, { name: e.target.value })}
          />
          {/* On a phone the duration and the price share a second line; wider, they join the first. */}
          <div className="order-3 col-span-2 grid grid-cols-2 gap-2 sm:contents">
            <input
              aria-label={`${middle} ${i + 1}`}
              className="min-w-0 rounded-xl px-2 py-2 text-[1.02rem] placeholder:text-stone/55 focus:bg-ivory focus:outline-none sm:order-2"
              placeholder={middle}
              value={r.duration}
              onChange={(e) => set(i, { duration: e.target.value })}
            />
            <input
              aria-label={`${t.price[lang]} ${i + 1}`}
              className="min-w-0 rounded-xl px-2 py-2 text-[1.02rem] placeholder:text-stone/55 focus:bg-ivory focus:outline-none sm:order-3"
              placeholder={lang === "tr" ? "Fiyat" : "Price"}
              inputMode="decimal"
              value={r.price}
              onChange={(e) => set(i, { price: clean("price", e.target.value) })}
            />
          </div>
          <span className="order-2 sm:order-4">
            <RemoveButton label={t.remove[lang]} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
          </span>
        </div>
      ))}
      <button type="button" className={`${ghostButton} justify-self-start`} onClick={() => onChange([...rows, { name: "", duration: "", price: "" }])}>
        <Plus className="size-4" /> {t.addRow[lang]}
      </button>
    </div>
  );
}

function Faq({ q, value, answers, onChange }: FieldProps) {
  const { lang } = useLang();
  if (q.kind !== "faq") return null;
  const rows = (value as FaqRow[]) ?? [];
  const asked = new Set(rows.map((r) => r.q));
  const suggestions = q
    .suggest(answers)
    .filter((s, i, all) => !asked.has(s[lang]) && all.findIndex((x) => x.en === s.en) === i);
  const set = (i: number, patch: Partial<FaqRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div>
      {suggestions.length ? (
        <div className="mb-5 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button key={s.en} type="button" className={`${ghostButton} text-left`} onClick={() => onChange([...rows, { q: s[lang], a: "" }])}>
              <Plus className="size-4" /> {s[lang]}
            </button>
          ))}
        </div>
      ) : null}
      <div className="grid gap-2.5">
        {rows.map((r, i) => (
          <div key={i} className="rounded-2xl border border-line bg-white p-3">
            <div className="flex items-start gap-2">
              <input
                aria-label={`${t.question[lang]} ${i + 1}`}
                className="min-w-0 flex-1 rounded-xl px-2 py-2 text-[1.02rem] font-medium placeholder:text-stone/55 focus:bg-ivory focus:outline-none"
                placeholder={t.question[lang]}
                value={r.q}
                onChange={(e) => set(i, { q: e.target.value })}
              />
              <RemoveButton label={t.remove[lang]} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
            </div>
            <textarea
              aria-label={`${t.answer[lang]} ${i + 1}`}
              rows={2}
              className="mt-1 w-full resize-y rounded-xl px-2 py-2 text-[1rem] placeholder:text-stone/55 focus:bg-ivory focus:outline-none"
              placeholder={t.answer[lang]}
              value={r.a}
              onChange={(e) => set(i, { a: e.target.value })}
            />
          </div>
        ))}
        <button type="button" className={`${ghostButton} justify-self-start`} onClick={() => onChange([...rows, { q: "", a: "" }])}>
          <Plus className="size-4" /> {t.ownQuestion[lang]}
        </button>
      </div>
    </div>
  );
}

function List({ q, value, onChange }: FieldProps) {
  const { lang } = useLang();
  if (q.kind !== "list") return null;
  const rows = Array.isArray(value) ? (value as string[]) : [""];
  return (
    <div className="grid gap-2.5">
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            data-autofocus={i === 0 ? true : undefined}
            aria-label={`${q.title[lang]} ${i + 1}`}
            className={field}
            placeholder={q.placeholder[lang]}
            inputMode={inputModeFor(q.check)}
            value={r}
            onChange={(e) => onChange(rows.map((x, j) => (j === i ? clean(q.check, e.target.value) : x)))}
          />
          {rows.length > 1 ? <RemoveButton label={t.remove[lang]} onClick={() => onChange(rows.filter((_, j) => j !== i))} /> : null}
        </div>
      ))}
      <button type="button" className={`${ghostButton} justify-self-start`} onClick={() => onChange([...rows, ""])}>
        <Plus className="size-4" /> {t.addRow[lang]}
      </button>
    </div>
  );
}

/** One line summing up an answer, for the review screen. */
export function summary(q: Question, v: Answer | undefined, lang: "en" | "tr"): string {
  if (v === undefined) return "—";
  switch (q.kind) {
    case "choice":
      return q.options.find((o) => o.id === v)?.label[lang] ?? String(v);
    case "multi":
      return (v as string[]).map((id) => q.options.find((o) => o.id === id)?.label[lang] ?? id).join(", ") || "—";
    case "hours": {
      const open = days.filter((d) => (v as Hours)[d].open);
      return open.length ? open.map((d) => `${dayName[d][lang].slice(0, 3)} ${(v as Hours)[d].from}–${(v as Hours)[d].to}`).join(" · ") : t.closed[lang];
    }
    case "priceList":
      return (v as PriceRow[]).filter((r) => r.name.trim()).map((r) => (r.price ? `${r.name} (${r.price})` : r.name)).join(", ") || "—";
    case "faq":
      return (v as FaqRow[]).filter((r) => r.q.trim()).map((r) => r.q).join(" · ") || "—";
    case "list":
      return (v as string[]).filter((s) => s.trim()).join(" · ") || "—";
    case "number":
      return `${v} ${q.unit[lang]}`;
    default:
      return String(v).trim() || "—";
  }
}
