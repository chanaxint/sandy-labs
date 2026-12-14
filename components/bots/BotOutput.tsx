"use client";

import { useState } from "react";
import { outputCopy as c } from "@/lib/bots/documents/copy";
import { fileNameFrom, mailHref, tableCsv, whatsappHref } from "@/lib/bots/documents/output";
import type { BotOutput as Output } from "@/lib/bots/documents/result";
import { useLang } from "@/lib/i18n/lang";

const firstRows = 25;

/**
 * What a bot made from one file, as the engine sent it: key figures, notes, a table (with a
 * CSV download for Excel) and drafts to copy or open in WhatsApp / e-mail. Shown folded under
 * the file; nothing is sent from here.
 */
export function BotOutput({ output }: { output: Output }) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <div data-bot-output className="grid gap-4">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="btn btn-quiet self-start" data-output-toggle>
        {open ? c.close[lang] : c.open[lang]} <span aria-hidden>{open ? "↑" : "↓"}</span>
      </button>
      {open ? (
        <div className="grid gap-6 rounded-2xl bg-white/50 p-4 sm:p-6">
          <h4 className="text-[1.15rem] font-medium">{output.title}</h4>
          {output.figures?.length ? (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4" data-output-figures>
              {output.figures.map((f) => (
                <div key={f.label} className="min-w-0">
                  <dt className="text-[0.8rem] text-stone">{f.label}</dt>
                  <dd className="font-medium break-words">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {output.notes?.length ? (
            <ul className="grid gap-1.5 text-[0.92rem]" data-output-notes>
              {output.notes.map((n) => (
                <li key={n} className="rounded-xl bg-[#f6e3d4] px-3 py-2 text-[#7a3a1a]">
                  {n}
                </li>
              ))}
            </ul>
          ) : null}
          {output.table ? <Table title={output.title} table={output.table} /> : null}
          {output.drafts?.length ? <Drafts drafts={output.drafts} /> : null}
          <p className="text-[0.86rem] text-stone">{c.check[lang]}</p>
        </div>
      ) : null}
    </div>
  );
}

function Table({ title, table }: { title: string; table: NonNullable<Output["table"]> }) {
  const { lang } = useLang();
  const [all, setAll] = useState(false);
  const rows = all ? table.rows : table.rows.slice(0, firstRows);
  const download = () => {
    const blob = new Blob([tableCsv(table.columns, table.rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileNameFrom(title, "csv");
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="grid gap-3">
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[32rem] border-collapse text-left text-[0.9rem]" data-output-table>
          <thead>
            <tr className="border-b border-line">
              {table.columns.map((col) => (
                <th key={col} scope="col" className="px-2 py-2 font-medium whitespace-nowrap text-stone">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line/60 align-top">
                {r.map((v, j) => (
                  <td key={j} className="px-2 py-2">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        {!all && table.rows.length > firstRows ? (
          <button type="button" className="btn btn-quiet" onClick={() => setAll(true)}>
            {c.more[lang].replace("{n}", String(table.rows.length))}
          </button>
        ) : null}
        <button type="button" className="btn btn-quiet" onClick={download} data-output-csv>
          {c.csv[lang]}
        </button>
      </div>
    </div>
  );
}

function Drafts({ drafts }: { drafts: NonNullable<Output["drafts"]> }) {
  const { lang } = useLang();
  const sendable = drafts.some((d) => d.phone || d.email);
  return (
    <section className="grid gap-3" aria-label={c.drafts[lang]}>
      <h5 className="text-[0.78rem] font-medium tracking-[0.16em] text-stone uppercase">
        {c.drafts[lang]} ({drafts.length})
      </h5>
      {sendable ? <p className="text-[0.88rem] text-stone">{c.sendNote[lang]}</p> : null}
      <ul className="grid gap-2" data-output-drafts>
        {drafts.map((d, i) => (
          <Draft key={i} draft={d} open={drafts.length === 1} />
        ))}
      </ul>
    </section>
  );
}

function Draft({ draft, open }: { draft: NonNullable<Output["drafts"]>[number]; open: boolean }) {
  const { lang } = useLang();
  const [copied, setCopied] = useState(false);
  const wa = draft.phone ? whatsappHref(draft.phone, draft.body) : null;
  const mail = draft.email ? mailHref(draft.email, draft.title, draft.body) : null;
  const page = draft.file?.endsWith(".html") ?? false;
  const [preview, setPreview] = useState(false);
  const download = () => {
    if (!draft.file) return;
    const type = page ? "text/html" : draft.file.endsWith(".csv") ? "text/csv" : "text/plain";
    const url = URL.createObjectURL(new Blob([draft.body], { type: `${type};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = draft.file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <li className="rounded-xl border border-line bg-white/60">
      <details open={open}>
        <summary className="cursor-pointer px-4 py-3 font-medium">{draft.title}</summary>
        <div className="grid gap-3 px-4 pb-4">
          {page ? null : <p className="text-[0.95rem] leading-relaxed whitespace-pre-wrap">{draft.body}</p>}
          {page && preview ? (
            // The engine's page, shown as it will look: sandboxed, no scripts, no links followed.
            <iframe title={draft.file} srcDoc={draft.body} sandbox="" className="h-[32rem] w-full rounded-lg border border-line bg-white" data-draft-preview />
          ) : null}
          <div className="flex flex-wrap gap-2">
            {draft.file ? (
              <button type="button" className="btn btn-solid" onClick={download} data-draft-download={draft.file}>
                {c.download[lang].replace("{file}", draft.file)}
              </button>
            ) : null}
            {page ? (
              <button type="button" className="btn btn-quiet" onClick={() => setPreview((v) => !v)} aria-expanded={preview} data-draft-preview-toggle>
                {preview ? c.hidePreview[lang] : c.preview[lang]}
              </button>
            ) : null}
            <button type="button" className="btn btn-quiet" onClick={() => void copy()} data-draft-copy>
              <span aria-live="polite">{copied ? c.copied[lang] : c.copy[lang]}</span>
            </button>
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-quiet" data-draft-whatsapp>
                {c.whatsapp[lang]} <span aria-hidden>↗</span>
              </a>
            ) : null}
            {mail ? (
              <a href={mail} className="btn btn-quiet" data-draft-email>
                {c.email[lang]}
              </a>
            ) : null}
          </div>
        </div>
      </details>
    </li>
  );
}
