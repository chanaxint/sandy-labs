"use client";

import Link from "next/link";
import { useState } from "react";
import { OrderResultView } from "@/components/bots/OrderResult";
import { DocumentHead, EngineNote, UploadNote, useDocuments, type DeskDocument, type DeskState } from "@/components/bots/DocumentParts";
import { botConnections } from "@/lib/bots/connections";
import { deskCopy, fileStatusCopy } from "@/lib/bots/documents/copy";
import { fileFields, guessMapping, headerRow, isPersonal, missingFields, type FileKind, type Mapping } from "@/lib/bots/orders/columns";
import { orderCopy as c, orderSlots } from "@/lib/bots/orders/copy";
import { readOrderResult } from "@/lib/bots/orders/result";
import type { Cell } from "@/lib/bots/orders/xlsx";
import { botSetups } from "@/lib/bots/setup";
import { useLang } from "@/lib/i18n/lang";

/** A file chosen for one slot, read here in the browser; nothing of it leaves until "Calculate". */
type Slot = { name: string; rows: Cell[][]; header: number; mapping: Mapping } | { name: string; error: keyof typeof c.errors } | { name: string; busy: true };

const maxBytes = 8 * 1024 * 1024;
const fmt = (lang: string, n: number) => new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB").format(n);

/**
 * The order suggestion bot's desk (beta; doc "The order suggestion bot"): four files read in the
 * browser (lib/bots/orders/sheet.ts), each column matched to what it holds, personal columns
 * shown as never read; the sales summed per product and month here (aggregate.ts) and sent as one
 * small JSON document through the shared document calls; each calculation as the engine returned it.
 */
export function OrderDesk({ workspaceId, state, documents: first }: { workspaceId: string; state: DeskState; documents: DeskDocument[] }) {
  const { lang } = useLang();
  const { documents, upload, send, remove } = useDocuments(`/api/workspaces/${workspaceId}/bots/orders`, first);
  const [slots, setSlots] = useState<Partial<Record<FileKind, Slot>>>({});
  const [made, setMade] = useState<{ products: number; rows: number; dropped: string[] } | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const name = botSetups.orders.name[lang];

  const head = (
    <header>
      <p className="eyebrow flex items-center gap-3">
        {name}
        <BetaBadge />
      </p>
      <h2 className="display-3 mt-4">{c.title[lang]}</h2>
    </header>
  );

  if (state === "not_set_up") {
    return (
      <div data-order-desk="not-set-up" className="grid max-w-[44rem] gap-5">
        {head}
        <p className="leading-relaxed text-ink/80">{c.notSetUp[lang]}</p>
        <Link href={`/bots/setup?bots=orders&to=${workspaceId}`} className="btn btn-solid self-start">
          {deskCopy.setUp[lang].replace("{name}", name)} <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }

  const choose = async (kind: FileKind, file: File) => {
    setSlots((s) => ({ ...s, [kind]: { name: file.name, busy: true } }));
    setMade(null);
    try {
      const { readSheet, SheetError } = await import("@/lib/bots/orders/sheet");
      try {
        const rows = readSheet(file.name, new Uint8Array(await file.arrayBuffer()));
        if (!rows.length) throw new SheetError("empty");
        const header = headerRow(rows, kind);
        setSlots((s) => ({ ...s, [kind]: { name: file.name, rows, header, mapping: guessMapping(rows[header] ?? [], kind) } }));
      } catch (e) {
        const code = e instanceof SheetError && e.message in c.errors ? (e.message as keyof typeof c.errors) : "other";
        setSlots((s) => ({ ...s, [kind]: { name: file.name, error: code } }));
      }
    } catch {
      setSlots((s) => ({ ...s, [kind]: { name: file.name, error: "other" } }));
    }
  };

  const ready = (kind: FileKind) => {
    const s = slots[kind];
    return Boolean(s && "rows" in s && missingFields(kind, s.mapping).length === 0);
  };
  const canSend = ready("sales") && ready("stock") && (["incoming", "products"] as const).every((k) => !slots[k] || ready(k)) && !upload.busy;

  const calculate = async () => {
    if (!canSend) return;
    const { aggregate } = await import("@/lib/bots/orders/aggregate");
    const files = Object.fromEntries(Object.entries(slots).filter(([, s]) => s && "rows" in s)) as Parameters<typeof aggregate>[0];
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const input = aggregate(files, day);
    const blob = new Blob([JSON.stringify(input)], { type: "application/json" });
    setMade({ products: input.sales.length, rows: input.sales_info.rows, dropped: input.sales_info.dropped_columns });
    if (blob.size > maxBytes) {
      setTooLarge(true);
      return;
    }
    setTooLarge(false);
    await send([new File([blob], `siparis-verisi-${day.replaceAll("-", "")}.json`, { type: "application/json" })]);
  };

  const later = botConnections.orders.later;
  const latestRead = documents.find((d) => d.status === "read")?.id ?? null;
  const shown = open ?? latestRead;

  return (
    <div data-order-desk={state} className="grid gap-10">
      <div className="grid gap-4">
        {head}
        <p className="max-w-[44rem] leading-relaxed text-ink/80">{c.lede[lang]}</p>
        <p className="max-w-[44rem] leading-relaxed text-ink/80">{c.realData[lang]}</p>
        <p data-order-privacy className="max-w-[44rem] rounded-2xl bg-beige/60 px-5 py-4 text-[0.95rem] leading-relaxed">
          {c.privacy[lang]}
        </p>
        <EngineNote state={state} />
      </div>

      <ol className="grid gap-4 lg:grid-cols-2">
        {orderSlots.map((s) => (
          <SlotCard
            key={s.kind}
            kind={s.kind}
            slot={slots[s.kind]}
            onFile={(f) => void choose(s.kind, f)}
            onMapping={(m) => setSlots((all) => {
              const cur = all[s.kind];
              return cur && "rows" in cur ? { ...all, [s.kind]: { ...cur, mapping: m } } : all;
            })}
            onClear={() => setSlots((all) => {
              const next = { ...all };
              delete next[s.kind];
              return next;
            })}
          />
        ))}
      </ol>

      <div className="grid gap-3">
        <button type="button" data-order-send className="btn btn-solid self-start disabled:opacity-50" disabled={!canSend} onClick={() => void calculate()}>
          {upload.busy ? c.sending[lang] : c.send[lang]}
        </button>
        {!ready("sales") || !ready("stock") ? <p className="text-[0.92rem] text-stone">{c.needBoth[lang]}</p> : null}
        {made ? (
          <p data-order-made className="text-[0.92rem] text-stone">
            {c.summarised[lang]
              .replace("{products}", fmt(lang, made.products))
              .replace("{rows}", fmt(lang, made.rows))
              .replace("{dropped}", made.dropped.length ? c.droppedCols[lang].replace("{cols}", made.dropped.join(", ")) : "")}
          </p>
        ) : null}
        {tooLarge ? <p className="text-[0.92rem] text-[#9a3412]">{c.tooLarge[lang]}</p> : null}
        <UploadNote upload={upload} wrongType={c.errors.other} />
      </div>

      <section aria-labelledby="order-runs" className="grid gap-4">
        <h3 id="order-runs" className="text-[0.78rem] font-medium tracking-[0.16em] text-stone uppercase">
          {c.runs[lang]} {documents.length ? `(${documents.length})` : ""}
        </h3>
        {documents.length ? (
          <ul className="grid gap-3">
            {documents.map((d) => {
              const r = d.status === "read" ? readOrderResult(d.result) : null;
              const isOpen = shown === d.id;
              return (
                <li key={d.id} data-order-run={d.status} className="grid gap-3 rounded-2xl border border-line px-5 py-4">
                  <DocumentHead doc={d} status={fileStatusCopy[d.status]} onRemove={() => remove(d)} />
                  {r ? (
                    <>
                      <p className="text-[0.95rem]">{r.summary}</p>
                      <button type="button" className="text-link self-start" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : d.id)}>
                        {isOpen ? c.hide[lang] : c.show[lang]}
                      </button>
                      {isOpen ? <OrderResultView result={r} /> : null}
                    </>
                  ) : null}
                  {d.status === "failed" && d.note ? <p className="text-[0.9rem] text-stone">{d.note}</p> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-stone">{c.noRuns[lang]}</p>
        )}
      </section>

      {later.length ? (
        <p className="text-[0.92rem] text-stone" data-connect-later>
          {deskCopy.later[lang]}: {later.map((l) => l[lang]).join(" · ")}
        </p>
      ) : null}

      <Link href={`/workspace/${workspaceId}/bots`} className="text-link self-start">
        ← {deskCopy.back[lang]}
      </Link>
    </div>
  );
}

export function BetaBadge() {
  const { lang } = useLang();
  return (
    <span data-beta className="rounded-full border border-current px-2 py-0.5 text-[0.7rem] leading-none tracking-[0.08em] normal-case">
      {c.beta[lang]}
    </span>
  );
}

function SlotCard({ kind, slot, onFile, onMapping, onClear }: { kind: FileKind; slot?: Slot; onFile: (f: File) => void; onMapping: (m: Mapping) => void; onClear: () => void }) {
  const { lang } = useLang();
  const meta = orderSlots.find((s) => s.kind === kind)!;
  const id = `order-file-${kind}`;
  const loaded = slot && "rows" in slot ? slot : null;
  const header = loaded ? (loaded.rows[loaded.header] ?? []) : [];
  const personal = header.map((h) => String(h ?? "")).filter((h) => h && isPersonal(h));
  const missing = loaded ? missingFields(kind, loaded.mapping) : [];
  const label = (f: string) => fileFields[kind].find((x) => x.id === f)?.label[lang] ?? f;
  const sample = (col: number) =>
    loaded
      ? loaded.rows
          .slice(loaded.header + 1, loaded.header + 4)
          .map((r) => r[col])
          .filter((v) => v !== null && v !== undefined && v !== "")
          .map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v)).slice(0, 18))
          .join(", ")
      : "";

  return (
    <li data-order-slot={kind} data-ready={(loaded && !missing.length) || undefined} className="grid content-start gap-3 rounded-[1.5rem] border border-line bg-cream px-5 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[1.1rem] font-medium">{meta.title[lang]}</h3>
        <span className="text-[0.82rem] text-stone">{meta.required ? c.required[lang] : c.optional[lang]}</span>
      </div>
      <p className="text-[0.92rem] leading-relaxed text-ink/75">{meta.hint[lang]}</p>

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={id} className="btn btn-quiet cursor-pointer">
          {slot ? c.replace[lang] : c.choose[lang]}
        </label>
        <input
          id={id}
          type="file"
          accept=".xlsx,.csv,.txt,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="sr-only"
          data-order-file={kind}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
        {slot ? (
          <>
            <span className="min-w-0 truncate text-[0.9rem]">{slot.name}</span>
            <button type="button" className="text-link text-[0.88rem]" onClick={onClear}>
              {c.clear[lang]}
            </button>
          </>
        ) : (
          <span className="text-[0.85rem] text-stone">{c.kinds[lang]}</span>
        )}
      </div>

      {slot && "busy" in slot ? <p className="text-[0.9rem] text-stone">{c.reading[lang]}</p> : null}
      {slot && "error" in slot ? (
        <p role="alert" data-order-error={slot.error} className="text-[0.92rem] text-[#9a3412]">
          {c.errors[slot.error][lang]}
        </p>
      ) : null}

      {loaded ? (
        <fieldset className="grid gap-2.5">
          <legend className="mb-1 text-[0.95rem] font-medium">
            {c.match[lang]} <span className="font-normal text-stone">({c.rowsRead[lang].replace("{n}", fmt(lang, Math.max(0, loaded.rows.length - loaded.header - 1)))})</span>
          </legend>
          <p className="text-[0.85rem] text-stone">{c.matchHint[lang]}</p>
          {fileFields[kind].map((f) => {
            const col = loaded.mapping[f.id];
            return (
              <div key={f.id} className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:items-center sm:gap-3">
                <label htmlFor={`${id}-${f.id}`} className="text-[0.9rem]">
                  {f.label[lang]}
                  {f.required ? <span aria-hidden> *</span> : null}
                </label>
                <div className="min-w-0">
                  <select
                    id={`${id}-${f.id}`}
                    data-order-field={f.id}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[0.92rem]"
                    value={col ?? ""}
                    onChange={(e) => {
                      const next = { ...loaded.mapping };
                      if (e.target.value === "") delete next[f.id];
                      else next[f.id] = Number(e.target.value);
                      onMapping(next);
                    }}
                  >
                    <option value="">{c.none[lang]}</option>
                    {header.map((h, i) => {
                      const text = String(h ?? "").trim() || `#${i + 1}`;
                      return isPersonal(text) ? null : (
                        <option key={i} value={i}>
                          {text}
                        </option>
                      );
                    })}
                  </select>
                  {col !== undefined && sample(col) ? (
                    <p className="mt-0.5 truncate text-[0.8rem] text-stone">
                      {c.sample[lang]} {sample(col)}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
          {personal.length ? (
            <p data-order-personal className="text-[0.85rem] text-stone">
              {c.notRead[lang]}: {personal.join(", ")}
            </p>
          ) : null}
          {missing.length ? (
            <p data-order-missing className="text-[0.88rem] text-[#9a3412]">
              {c.missing[lang].replace("{fields}", missing.map(label).join(", "))}
            </p>
          ) : null}
        </fieldset>
      ) : null}
    </li>
  );
}
