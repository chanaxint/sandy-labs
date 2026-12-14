"use client";

import Link from "next/link";
import { useState } from "react";
import { BotOutput } from "@/components/bots/BotOutput";
import { KnowledgeAsk } from "@/components/bots/KnowledgeAsk";
import { DocumentHead, DropZone, EngineNote, UploadNote, useDocuments, type DeskDocument, type DeskState } from "@/components/bots/DocumentParts";
import { botConnections } from "@/lib/bots/connections";
import { briefCopy, deskCopy, fileDeskCopy, fileStatusCopy, isBrandBot, type BrandBot } from "@/lib/bots/documents/copy";
import { acceptFor } from "@/lib/bots/documents/files";
import { readFileResult } from "@/lib/bots/documents/result";
import { botSetups } from "@/lib/bots/setup";
import { useLang } from "@/lib/i18n/lang";
import { wordy } from "@/lib/text/wordy";

export type FileBot = keyof typeof fileDeskCopy;

/**
 * A bot's connect page when it works from the customer's files (collections, weekly report,
 * product copy, knowledge, quotes, grants; the brand bots take a typed note too): what to upload and why, the drop area, and each
 * file as it really stands with the bot engine; what the engine said once it took one in.
 * The one-click connections that come later are named, not offered.
 */
export function FileDesk({ workspaceId, bot, state, documents: first }: { workspaceId: string; bot: FileBot; state: DeskState; documents: DeskDocument[] }) {
  const { lang } = useLang();
  const c = fileDeskCopy[bot];
  const { documents, upload, send, remove } = useDocuments(`/api/workspaces/${workspaceId}/bots/${bot}`, first);
  const later = botConnections[bot].later;
  const head = (
    <header>
      <p className="eyebrow">{botSetups[bot].name[lang]}</p>
      <h2 className="display-3 mt-4">{c.title[lang]}</h2>
    </header>
  );

  if (state === "not_set_up") {
    return (
      <div data-file-desk="not-set-up" data-bot={bot} className="grid max-w-[44rem] gap-5">
        {head}
        <p className="leading-relaxed text-ink/80">{c.notSetUp[lang]}</p>
        <Link href={`/bots/setup?bots=${bot}&to=${workspaceId}`} className="btn btn-solid self-start">
          {deskCopy.setUp[lang].replace("{name}", botSetups[bot].name[lang])} <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }

  return (
    <div data-file-desk={state} data-bot={bot} className="grid gap-10">
      <div className="grid gap-4">
        {head}
        <p className="max-w-[44rem] leading-relaxed text-ink/80">{c.lede[lang]}</p>
        <ul className="grid max-w-[44rem] gap-1.5 text-[0.98rem]">
          {c.what.map((w) => (
            <li key={w.en} className="flex gap-3">
              <span aria-hidden className="text-stone">
                —
              </span>
              <span>{w[lang]}</span>
            </li>
          ))}
        </ul>
        <EngineNote state={state} />
      </div>

      {bot === "knowledge" && state === "live" ? <KnowledgeAsk workspaceId={workspaceId} /> : null}

      {isBrandBot(bot) ? <BriefBox bot={bot} busy={upload.busy} onSend={(f) => void send([f])} /> : null}

      <DropZone accept={acceptFor(bot)} busy={upload.busy} drop={c.drop} kinds={c.kinds} photo={bot === "grants"} onFiles={(f) => void send(f)} />
      <UploadNote upload={upload} wrongType={c.wrongType} />

      <section aria-labelledby="file-list" className="grid gap-4">
        <h3 id="file-list" className="text-[0.78rem] font-medium tracking-[0.16em] text-stone uppercase">
          {c.list[lang]} {documents.length ? `(${documents.length})` : ""}
        </h3>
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

function Row({ doc, onRemove }: { doc: DeskDocument; onRemove: () => void }) {
  const { lang } = useLang();
  const r = doc.status === "read" ? readFileResult(doc.result) : null;
  const count = (s: string, n: number) => s.replace("{n}", new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB").format(n));
  const facts = r ? [r.summary, r.rows !== undefined ? count(deskCopy.rows[lang], r.rows) : null, r.pages !== undefined ? count(deskCopy.pages[lang], r.pages) : null].filter(Boolean) : [];
  return (
    <li data-file={doc.status} className="grid gap-2 rounded-2xl border border-line px-5 py-4">
      <DocumentHead doc={doc} status={fileStatusCopy[doc.status]} onRemove={onRemove} />
      {facts.length ? <p className="text-[0.92rem]">{facts.join(" · ")}</p> : null}
      {r?.warnings?.length ? (
        <ul className="flex flex-wrap gap-2 text-[0.86rem]">
          {r.warnings.map((w) => (
            <li key={w} className="rounded-full bg-[#f6e3d4] px-3 py-1 text-[#7a3a1a]">
              {w}
            </li>
          ))}
        </ul>
      ) : null}
      {doc.status === "failed" && doc.note ? <p className="text-[0.9rem] text-stone">{doc.note}</p> : null}
      {r?.output ? <BotOutput output={r.output} /> : null}
    </li>
  );
}

/**
 * The brand bots' note: a few lines about this time (the month, a campaign, what's new), sent
 * as a text file through the same upload, so the engine reads it like any document.
 */
function BriefBox({ bot, busy, onSend }: { bot: BrandBot; busy: boolean; onSend: (file: File) => void }) {
  const { lang } = useLang();
  const [text, setText] = useState("");
  const [short, setShort] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!wordy(t, 10)) {
      setShort(true);
      return;
    }
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    onSend(new File([t], `brief-${stamp}.txt`, { type: "text/plain" }));
    setText("");
    setShort(false);
  };
  return (
    <form onSubmit={submit} className="grid max-w-[44rem] gap-3" data-brief>
      <label htmlFor="brief" className="text-[0.78rem] font-medium tracking-[0.16em] text-stone uppercase">
        {briefCopy.label[lang]}
      </label>
      <textarea
        id="brief"
        name="brief"
        rows={4}
        maxLength={8000}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (short) setShort(false);
        }}
        placeholder={briefCopy.placeholder[bot][lang]}
        aria-invalid={short || undefined}
        aria-describedby={short ? "brief-short" : undefined}
        className="w-full rounded-2xl border border-line bg-white/70 px-4 py-3 text-[1rem] leading-relaxed outline-none focus-visible:border-ink"
      />
      {short ? (
        <p id="brief-short" className="text-[0.9rem] text-[#7a3a1a]" data-brief-short>
          {briefCopy.short[lang]}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-solid" disabled={busy} data-brief-send>
          {busy ? briefCopy.making[lang] : briefCopy.make[lang]} <span aria-hidden>→</span>
        </button>
        <span className="text-[0.9rem] text-stone">{briefCopy.or[lang]}</span>
      </div>
    </form>
  );
}
