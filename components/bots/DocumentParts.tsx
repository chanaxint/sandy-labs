"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { deskCopy as c } from "@/lib/bots/documents/copy";
import type { BotDocumentStatus } from "@/lib/db/types";
import { useLang } from "@/lib/i18n/lang";
import type { Localized } from "@/lib/i18n/types";

/**
 * What every file desk shares (the invoices desk and the other bots' desks): the list as the
 * server has it, uploads (each file its own request, a few at a time), removal, and a fresh
 * look every few seconds while some file is with the bot engine.
 */

export type DeskState = "not_set_up" | "engine_off" | "not_live" | "live";
export type DeskDocument = { id: string; file_name: string; status: BotDocumentStatus; note: string | null; created_at: string; bytes: number; result: unknown };

type Why = "file_type" | keyof typeof c.refusedWhy;
export type Upload = { added: number; duplicates: number; refused: { name: string; why: Why }[]; at: number; total: number; busy: boolean };
const noUpload: Upload = { added: 0, duplicates: 0, refused: [], at: 0, total: 0, busy: false };

/** At most this many uploads at once (each under the 8 MB limit). */
const parallel = 3;
const maxBytes = 8 * 1024 * 1024;

export function useDocuments(base: string, first: DeskDocument[]) {
  const [documents, setDocuments] = useState(first);
  const [upload, setUpload] = useState<Upload>(noUpload);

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
        if (file.size > maxBytes) {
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
            const why: Why = res.status === 429 ? "rate_limited" : body?.error === "file_type" ? "file_type" : body?.error === "too_large" ? "too_large" : "other";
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

  return { documents, upload, send, remove };
}

/** The drop area with "Choose files" (and, where photos are taken, "Take a photo"). */
export function DropZone({ accept, busy, drop, kinds, photo, onFiles }: { accept: string; busy: boolean; drop: Localized; kinds: Localized; photo?: boolean; onFiles: (files: File[]) => void }) {
  const { lang } = useLang();
  const [over, setOver] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onFiles([...e.dataTransfer.files]);
  };
  return (
    <div
      data-desk-drop
      data-over={over || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={`grid place-items-center gap-4 rounded-[1.5rem] border-2 border-dashed px-6 py-12 text-center transition-colors ${over ? "border-ink bg-beige/70" : "border-line bg-cream"}`}
    >
      <p className="text-[1.2rem] font-medium">{over ? c.dropActive[lang] : drop[lang]}</p>
      <p className="text-stone">{c.or[lang]}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="btn btn-solid disabled:opacity-50" onClick={() => files.current?.click()} disabled={busy}>
          {c.choose[lang]}
        </button>
        {photo ? (
          // On a phone this opens the camera; elsewhere it picks a picture.
          <button type="button" className="btn btn-quiet disabled:opacity-50" onClick={() => camera.current?.click()} disabled={busy}>
            {c.photo[lang]}
          </button>
        ) : null}
      </div>
      <p className="text-[0.88rem] text-stone">{kinds[lang]}</p>
      <input
        ref={files}
        type="file"
        multiple
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-desk-files
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {photo ? (
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            onFiles([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      ) : null}
    </div>
  );
}

/** What the last upload did: added, already there, refused and why. */
export function UploadNote({ upload, wrongType }: { upload: Upload; wrongType: Localized }) {
  const { lang } = useLang();
  if (!upload.total) return null;
  const n = (s: string, v: number) => s.replace("{n}", String(v)).replace("{total}", String(upload.total));
  return (
    <div role="status" aria-live="polite" data-desk-upload className="grid gap-1 text-[0.98rem]">
      {upload.busy ? <p>{n(c.uploading[lang], upload.at)}</p> : null}
      {!upload.busy && upload.added ? <p>{n(c.added[lang], upload.added)}</p> : null}
      {upload.duplicates ? <p data-desk-duplicates>{n(c.duplicates[lang], upload.duplicates)}</p> : null}
      {upload.refused.length ? (
        <div className="text-[#9a3b2e]">
          <p>{n(c.refused[lang], upload.refused.length)}</p>
          <ul className="mt-1 text-[0.9rem]">
            {upload.refused.slice(0, 8).map((r, i) => (
              <li key={`${r.name}-${i}`}>
                {r.name}: {r.why === "file_type" ? wrongType[lang] : c.refusedWhy[r.why][lang]}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** The note over a desk while the bot isn't running. */
export function EngineNote({ state }: { state: DeskState }) {
  const { lang } = useLang();
  if (state === "live" || state === "not_set_up") return null;
  return (
    <p data-engine-note className="max-w-[44rem] rounded-2xl border border-line bg-cream px-5 py-4 text-[0.98rem] leading-relaxed">
      {state === "engine_off" ? c.engineOff[lang] : c.notLive[lang]}
    </p>
  );
}

/** A file's name, where it stands and "Remove". */
export function DocumentHead({ doc, status, onRemove }: { doc: DeskDocument; status: Localized; onRemove: () => void }) {
  const { lang } = useLang();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 truncate font-medium">{doc.file_name}</p>
      <div className="flex items-center gap-3">
        <span className={`rounded-full border px-3 py-1 text-[0.82rem] ${doc.status === "failed" ? "border-[#9a3b2e] text-[#9a3b2e]" : "border-line"}`}>{status[lang]}</span>
        <button type="button" onClick={onRemove} aria-label={c.removeLabel[lang].replace("{name}", doc.file_name)} className="text-[0.88rem] text-stone underline-offset-4 hover:text-ink hover:underline">
          {c.remove[lang]}
        </button>
      </div>
    </div>
  );
}
