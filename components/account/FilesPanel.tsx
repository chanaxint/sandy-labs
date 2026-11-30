"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { deleteFileAction } from "@/app/(account)/workspace/actions";
import { LDate } from "@/components/account/T";
import { actionErrors, workspaceCopy, type ActionError } from "@/lib/account/copy";
import { useLang } from "@/lib/i18n/lang";

export type FileItem = { id: string; name: string; label: string | null; bytes: number | null; created_at: string; url: string | null };

const maxBytes = 8 * 1024 * 1024;
const accept = ".png,.jpg,.jpeg,.webp,.gif,.svg,.pdf,.txt,.md,.csv,.docx,.xlsx,.pptx,.mp4,.webm";

function size(bytes: number | null, lang: "en" | "tr") {
  if (bytes == null) return "";
  const mb = bytes / (1024 * 1024);
  const n = new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1 });
  return mb >= 1 ? `${n.format(mb)} MB` : `${n.format(Math.max(1, Math.round(bytes / 1024)))} KB`;
}

/** Upload (to the workspace's private storage), list with short-lived links, delete. */
export function FilesPanel({ workspaceId, files }: { workspaceId: string; files: FileItem[] }) {
  const { lang } = useLang();
  const router = useRouter();
  const c = workspaceCopy.files;
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);

  const upload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size) return;
    if (file.size > maxBytes) return setError("too_large");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/files`, { method: "POST", body: data });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: ActionError } | null;
        setError(body?.error && body.error in actionErrors ? body.error : "generic");
      } else {
        form.current?.reset();
        router.refresh();
      }
    } catch {
      setError("generic");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(c.removeConfirm[lang])) return;
    setError(null);
    const r = await deleteFileAction(workspaceId, id);
    if (r.error) setError(r.error);
    router.refresh();
  };

  return (
    <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-7">
        <p className="eyebrow">{c.eyebrow[lang]}</p>
        <h2 className="display-3 mt-4 max-w-[34rem]">{c.title[lang]}</h2>
        <p className="mt-4 max-w-[40rem] leading-relaxed text-ink/75">{c.lede[lang]}</p>
        {files.length ? (
          <ul className="mt-10 border-t border-line">
            {files.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
                <div className="min-w-0">
                  <p className="truncate">{f.label ?? f.name}</p>
                  <p className="text-[0.82rem] text-stone">
                    {f.label ? `${f.name} · ` : ""}
                    {size(f.bytes, lang)} · <LDate iso={f.created_at} />
                  </p>
                </div>
                <div className="flex items-center gap-5 text-[0.92rem]">
                  {f.url ? (
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-link">
                      {c.open[lang]}
                    </a>
                  ) : (
                    <span className="text-stone">{c.linkMissing[lang]}</span>
                  )}
                  <button type="button" onClick={() => remove(f.id)} className="text-link text-[#9a3b2e]">
                    {c.remove[lang]}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-10 border-t border-line pt-5 text-stone">{c.empty[lang]}</p>
        )}
      </div>
      <aside className="lg:col-span-5">
        <form ref={form} onSubmit={upload} className="grid gap-4 rounded-[1.25rem] border border-line bg-cream p-5 sm:p-7">
          <div className="grid gap-2">
            <label htmlFor="file" className="text-[0.9rem] text-ink/80">
              {c.choose[lang]}
            </label>
            <input id="file" name="file" type="file" required accept={accept} className="field file:mr-3 file:rounded-full file:border-0 file:bg-beige file:px-3 file:py-1.5" aria-describedby="file-limits" />
            <p id="file-limits" className="text-[0.82rem] text-stone">
              {c.limits[lang]}
            </p>
          </div>
          <div className="grid gap-2">
            <label htmlFor="file-label" className="text-[0.9rem] text-ink/80">
              {c.label[lang]}
            </label>
            <input id="file-label" name="label" maxLength={120} className="field" />
          </div>
          <p role="alert" aria-live="polite" className="min-h-[1.25rem] text-[0.9rem] text-[#9a3b2e]">
            {error ? actionErrors[error][lang] : null}
          </p>
          <div>
            <button type="submit" disabled={busy} className="btn btn-solid disabled:opacity-60">
              {busy ? c.uploading[lang] : c.upload[lang]}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
