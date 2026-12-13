"use client";

import Link from "next/link";
import { DocumentHead, DropZone, EngineNote, UploadNote, useDocuments, type DeskDocument, type DeskState } from "@/components/bots/DocumentParts";
import { acceptFor } from "@/lib/bots/documents/files";
import { invoiceDeskCopy as c } from "@/lib/bots/invoices/copy";
import { invoiceIssueCopy, readInvoiceResult } from "@/lib/bots/invoices/result";
import { useLang } from "@/lib/i18n/lang";

export type { DeskDocument, DeskState };

/**
 * The invoices desk: drop or choose invoices (or photograph one on a phone), each uploaded on
 * its own; the same file twice is said, not added. The list shows each invoice as it really
 * stands: waiting for the bot engine, in line, being read, read (its figures and what the
 * reader noticed) or not readable. The Excel is offered only once something was really read.
 */
export function InvoiceDesk({ workspaceId, state, documents: first }: { workspaceId: string; state: DeskState; documents: DeskDocument[] }) {
  const { lang } = useLang();
  const base = `/api/workspaces/${workspaceId}/bots/invoices`;
  const { documents, upload, send, remove } = useDocuments(base, first);

  if (state === "not_set_up") {
    return (
      <div data-invoice-desk="not-set-up" className="grid max-w-[44rem] gap-5">
        <Header />
        <p className="leading-relaxed text-ink/80">{c.notSetUp[lang]}</p>
        <Link href={`/bots/setup?bots=invoices&to=${workspaceId}`} className="btn btn-solid self-start">
          {c.setUp[lang]} <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }

  const read = documents.filter((d) => d.status === "read").length;
  return (
    <div data-invoice-desk={state} className="grid gap-10">
      <div className="grid gap-4">
        <Header />
        <p className="max-w-[44rem] leading-relaxed text-ink/80">{c.lede[lang]}</p>
        <EngineNote state={state} />
      </div>

      <DropZone accept={acceptFor("invoices")} busy={upload.busy} drop={c.drop} kinds={c.kinds} photo onFiles={(f) => void send(f)} />
      <UploadNote upload={upload} wrongType={c.wrongType} />

      <section aria-labelledby="invoice-list" className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h3 id="invoice-list" className="text-[0.78rem] font-medium tracking-[0.16em] text-stone uppercase">
            {c.list[lang]} {documents.length ? `(${documents.length})` : ""}
          </h3>
          {read ? (
            <a href={`${base}/export?lang=${lang}`} data-invoice-export className="btn btn-quiet">
              {c.export[lang]} <span aria-hidden>↓</span>
            </a>
          ) : documents.length ? (
            <p className="text-[0.9rem] text-stone">{c.exportNone[lang]}</p>
          ) : null}
        </div>
        {documents.length ? (
          <ul className="grid gap-2">
            {documents.map((d) => (
              <Row key={d.id} doc={d} onRemove={() => remove(d)} />
            ))}
          </ul>
        ) : (
          <p className="text-stone">{c.empty[lang]}</p>
        )}
      </section>

      <Link href={`/workspace/${workspaceId}/bots`} className="text-link self-start">
        ← {c.back[lang]}
      </Link>
    </div>
  );
}

function Header() {
  const { lang } = useLang();
  return (
    <header>
      <p className="eyebrow">{c.eyebrow[lang]}</p>
      <h2 className="display-3 mt-4">{c.title[lang]}</h2>
    </header>
  );
}

function Row({ doc, onRemove }: { doc: DeskDocument; onRemove: () => void }) {
  const { lang } = useLang();
  const r = doc.status === "read" ? readInvoiceResult(doc.result) : null;
  const money = (v: number | undefined) =>
    v === undefined ? "–" : new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + (r?.currency ? ` ${r.currency}` : "");
  return (
    <li data-invoice={doc.status} className="grid gap-3 rounded-2xl border border-line px-5 py-4">
      <DocumentHead doc={doc} status={c.status[doc.status]} onRemove={onRemove} />
      {r ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[0.92rem] sm:grid-cols-3 lg:grid-cols-6">
          {(
            [
              ["supplier", r.supplier ?? "–"],
              ["number", r.number ?? "–"],
              ["date", r.date ?? "–"],
              ["net", money(r.net)],
              ["vat", money(r.vat)],
              ["total", money(r.total)],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-stone">{c.fields[k][lang]}</dt>
              <dd className="truncate">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {r?.issues?.length ? (
        <ul className="flex flex-wrap gap-2 text-[0.86rem]">
          {r.issues.map((i) => (
            <li key={i} className="rounded-full bg-[#f6e3d4] px-3 py-1 text-[#7a3a1a]">
              {invoiceIssueCopy[i][lang]}
            </li>
          ))}
        </ul>
      ) : null}
      {doc.status === "failed" && doc.note ? <p className="text-[0.9rem] text-stone">{doc.note}</p> : null}
    </li>
  );
}
