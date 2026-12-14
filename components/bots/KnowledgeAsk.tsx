"use client";

import { useState } from "react";
import { actionErrors, clientError } from "@/lib/account/copy";
import { askCopy as c } from "@/lib/bots/documents/copy";
import { useLang } from "@/lib/i18n/lang";

type Answer = { answer: string; found: boolean; sources: { n: number; file: string; part: number }[] };

/**
 * Ask the knowledge assistant: a question, answered by the bot engine from the documents on
 * this page only, with the file and part of each source. Nothing is kept on the site.
 */
export function KnowledgeAsk({ workspaceId }: { workspaceId: string }) {
  const { lang } = useLang();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (q.length < 3 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/bots/knowledge/ask`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, lang }),
      });
      const body = (await res.json().catch(() => null)) as (Answer & { error?: string }) | null;
      if (res.ok && body) setAnswer(body);
      else setError(actionErrors[clientError(res.status === 429 && !body?.error ? "rate_limited" : body?.error)][lang]);
    } catch {
      setError(actionErrors.generic[lang]);
    }
    setBusy(false);
  };
  return (
    <section aria-labelledby="ask-title" className="grid max-w-[44rem] gap-4" data-knowledge-ask>
      <h3 id="ask-title" className="text-[0.78rem] font-medium tracking-[0.16em] text-stone uppercase">
        {c.title[lang]}
      </h3>
      <form onSubmit={(e) => void ask(e)} className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="ask-question">
          {c.label[lang]}
        </label>
        <input
          id="ask-question"
          name="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={1000}
          autoComplete="off"
          placeholder={c.placeholder[lang]}
          className="min-w-0 flex-1 rounded-full border border-line bg-white/70 px-5 py-3"
        />
        <button type="submit" disabled={busy || question.trim().length < 3} className="btn btn-solid disabled:opacity-50">
          {busy ? c.asking[lang] : c.ask[lang]}
        </button>
      </form>
      <div aria-live="polite">
        {error ? (
          <p role="alert" className="text-[0.92rem] text-[#9a3b2e]">
            {error}
          </p>
        ) : null}
        {answer ? (
          <div className="grid gap-3 rounded-2xl border border-line bg-white/60 p-5" data-knowledge-answer={answer.found ? "found" : "not-found"}>
            <p className="leading-relaxed whitespace-pre-wrap">{answer.answer}</p>
            {answer.sources.length ? (
              <ul className="grid gap-1 text-[0.88rem] text-stone">
                {answer.sources.map((s) => (
                  <li key={`${s.n}-${s.file}-${s.part}`}>
                    [{s.n}] {s.file} · {c.part[lang]} {s.part}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
