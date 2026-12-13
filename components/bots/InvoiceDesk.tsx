"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { invoiceDeskCopy as c } from "@/lib/bots/invoices/copy";
import { invoiceIssueCopy, readInvoiceResult } from "@/lib/bots/invoices/result";
import type { BotDocumentStatus } from "@/lib/db/types";
import { useLang } from "@/lib/i18n/lang";

export type DeskState = "not_set_up" | "engine_off" | "not_live" | "live";
export type DeskDocument = { id: string; file_name: string; status: BotDocumentStatus; note: string | null; created_at: string; bytes: number; result: unknown };

type Upload = { added: number; duplicates: number; refused: { name: string; why: keyof typeof c.refusedWhy }[]; at: number; total: number; busy: boolean };
const noUpload: Upload = { added: 0, duplicates: 0, refused: [], at: 0, total: 0, busy: false };

/** At most this many uploads at once (each file is its own request, under the 8 MB limit). */
const parallel = 3;
const accept = ".pdf,.jpg,.jpeg,.png,.webp,.heic,.xml,application/pdf,image/*,application/xml,text/xml";

/**
 * The invoices desk: drop or choose invoices (or photograph one on a phone), each uploaded on
 * its own; the same file twice is said, not added. The list shows each invoice as it really
 * stands: waiting for the bot engine, in line, being read, read (its figures and what the
 * reader noticed) or not readable. The Excel is offered only once something was really read.
 */
export function InvoiceDesk({ workspaceId, state, documents: first }: { workspaceId: string; state: DeskState; documents: DeskDocument[] }) {
  const { lang } = useLang();
  const [documents, setDocuments] = useState(first);
  const [upload, setUpload] = useState<Upload>(noUpload);
  const [over, setOver] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const base = `/api/workspaces/${workspaceId}/bots/invoices`;

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${base}/documents`, { cache: "no-store" });
      if (!res.ok) return;
      const body = (await res.json()) as { documents?: DeskDocument[] };
      if (body.documents) setDocuments(body.documents);
    } catch {
      // The list stays as it was; the next refresh tries again.
    }
  }, [base]);

  // While some are in line or being read, look again every few seconds.
  const moving = documents.some((d) => d.status === "queued" || d.status === "reading");
  useEffect(() => {
    if (!moving) return;
    const t = window.setInterval(refresh, 5000);
    return () => window.clearInterval(t);
  }, [moving, refresh]);

  const send = async (list: File[]) => {
    if (!list.length || upload.busy) return;
    const result: Upload = { ...noUpload, total: list.length, busy: true };
    setUpload({ ...result });
    let next = 0;
    const one = async () => {
      while (next < list.length) {
        const file = list[next++];
        result.at = Math.min(result.at + 1, list.length);
        setUpload({ ...result });
        if (file.size > 8 * 1024 * 1024) {
          result.refused.push({ name: file.name, why: "too_large" });
          continue;
        }
        const form = new FormData();
        form.append("file", file);
        try {
          const res = await fetch(`${base}/documents`, { method: "POST", body: form });
          const body = (await res.json().catch(() => null)) as { document?: { duplicate?: boolean }; error?: string } | null;
          if (res.ok && body?.document) {
            if (body.document.duplicate) result.duplicates++;
            else result.added++;
          } else {
            const why = res.status === 429 ? "rate_limited" : body?.error === "file_type" ? "file_type" : body?.error === "too_large" ? "too_large" : "other";
            result.refused.push({ name: file.name, why });
          }
        } catch {
          result.refused.push({ name: file.name, why: "other" });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(parallel, list.length) }, one));
    setUpload({ ...result, busy: false });
    await refresh();
  };

  const remove = async (d: DeskDocument) => {
    setDocuments((all) => all.filter((x) => x.id !== d.id));
    try {
      const res = await fetch(`${base}/documents/${d.id}`, { method: "DELETE" });
      if (!res.ok) await refresh();
    } catch {
      await refresh();
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void send([...e.dataTransfer.files]);
  };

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
        {state !== "live" ? (
          <p data-engine-note className="max-w-[44rem] rounded-2xl border border-line bg-cream px-5 py-4 text-[0.98rem] leading-relaxed">
            {state === "engine_off" ? c.engineOff[lang] : c.notLive[lang]}
          </p>
        ) : null}
      </div>

      <div
        data-invoice-drop
        data-over={over || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`grid place-items-center gap-4 rounded-[1.5rem] border-2 border-dashed px-6 py-12 text-center transition-colors ${over ? "border-ink bg-beige/70" : "border-line bg-cream"}`}
      >
        <p className="text-[1.2rem] font-medium">{over ? c.dropActive[lang] : c.drop[lang]}</p>
        <p className="text-stone">{c.or[lang]}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className="btn btn-solid disabled:opacity-50" onClick={() => files.current?.click()} disabled={upload.busy}>
            {c.choose[lang]}
          </button>
          {/* On a phone this opens the camera; elsewhere it picks a picture. */}
          <button type="button" className="btn btn-quiet disabled:opacity-50" onClick={() => camera.current?.click()} disabled={upload.busy}>
            {c.photo[lang]}
          </button>
        </div>
        <p className="text-[0.88rem] text-stone">{c.kinds[lang]}</p>
        <input
          ref={files}
          type="file"
          multiple
          accept={accept}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          data-invoice-files
          onChange={(e) => {
            void send([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void send([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>

      <UploadNote upload={upload} />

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

function UploadNote({ upload }: { upload: Upload }) {
  const { lang } = useLang();
  if (!upload.total) return null;
  const n = (s: string, v: number) => s.replace("{n}", String(v)).replace("{total}", String(upload.total));
  return (
    <div role="status" aria-live="polite" data-invoice-upload className="grid gap-1 text-[0.98rem]">
      {upload.busy ? <p>{n(c.uploading[lang], upload.at)}</p> : null}
      {!upload.busy && upload.added ? <p>{n(c.added[lang], upload.added)}</p> : null}
      {upload.duplicates ? <p data-invoice-duplicates>{n(c.duplicates[lang], upload.duplicates)}</p> : null}
      {upload.refused.length ? (
        <div className="text-[#9a3b2e]">
          <p>{n(c.refused[lang], upload.refused.length)}</p>
          <ul className="mt-1 text-[0.9rem]">
            {upload.refused.slice(0, 8).map((r, i) => (
              <li key={`${r.name}-${i}`}>
                {r.name}: {c.refusedWhy[r.why][lang]}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Row({ doc, onRemove }: { doc: DeskDocument; onRemove: () => void }) {
  const { lang } = useLang();
  const r = doc.status === "read" ? readInvoiceResult(doc.result) : null;
  const money = (v: number | undefined) =>
    v === undefined ? "–" : new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + (r?.currency ? ` ${r.currency}` : "");
  return (
    <li data-invoice={doc.status} className="grid gap-3 rounded-2xl border border-line px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 truncate font-medium">{doc.file_name}</p>
        <div className="flex items-center gap-3">
          <span className={`rounded-full border px-3 py-1 text-[0.82rem] ${doc.status === "failed" ? "border-[#9a3b2e] text-[#9a3b2e]" : "border-line"}`}>{c.status[doc.status][lang]}</span>
          <button type="button" onClick={onRemove} aria-label={c.removeLabel[lang].replace("{name}", doc.file_name)} className="text-[0.88rem] text-stone underline-offset-4 hover:text-ink hover:underline">
            {c.remove[lang]}
          </button>
        </div>
      </div>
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
