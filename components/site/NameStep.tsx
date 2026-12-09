"use client";

import { ArrowLeft, RefreshCw } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n/lang";
import { createCopy } from "@/lib/site/create";
import { nameCopy, type NameIdea } from "@/lib/site/names";

const ease = [0.22, 1, 0.36, 1] as const;
const primary =
  "select-dark flex w-full items-center justify-center gap-2 rounded-full bg-snow py-3.5 font-medium text-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-40";
const secondary =
  "create-back flex w-full items-center justify-center gap-2 rounded-full border border-snow/35 py-3.5 text-snow transition-colors hover:border-snow disabled:opacity-40";

type Status = "loading" | "ready" | "not_configured" | "failed" | "busy";

/**
 * "I need a name", at the end of the start flow: names found from the visitor's own answers
 * (the industry and what they wrote about the brand; app/api/name-ideas), one at a time,
 * large. They keep one ("I like this name"), see another (more are found when the list runs
 * out), or write their own. Without a connected assistant it says so and offers their own
 * name or going on without one: no name is ever made up here without it.
 */
export function NameStep({
  industry,
  brief,
  onChoose,
  onSkip,
  onBack,
}: {
  industry: string;
  brief: string;
  onChoose: (name: string) => void;
  onSkip: () => void;
  onBack: () => void;
}) {
  const { lang } = useLang();
  const t = nameCopy;
  const [ideas, setIdeas] = useState<NameIdea[]>([]);
  const [at, setAt] = useState(0);
  const [status, setStatus] = useState<Status>("loading");
  const [own, setOwn] = useState(false);
  const [ownName, setOwnName] = useState("");
  const asked = useRef(false);

  const find = useCallback(
    async (exclude: string[]) => {
      setStatus("loading");
      try {
        const res = await fetch("/api/name-ideas", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ industry, brief, lang, exclude }),
        });
        if (res.status === 503) return setStatus("not_configured");
        if (res.status === 429) return setStatus("busy");
        if (!res.ok) return setStatus("failed");
        const body = (await res.json()) as { ideas?: NameIdea[] };
        const fresh = (body.ideas ?? []).filter((i) => i.name.trim());
        if (!fresh.length) return setStatus("failed");
        setIdeas((list) => [...list, ...fresh]);
        setStatus("ready");
      } catch {
        setStatus("failed");
      }
    },
    [industry, brief, lang],
  );

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void find([]);
  }, [find]);

  const idea = ideas[at];
  const another = () => {
    if (at + 1 < ideas.length) setAt(at + 1);
    else {
      setAt(ideas.length);
      void find(ideas.map((i) => i.name));
    }
  };

  const ownField = (
    <div className="mt-2">
      <label htmlFor="own-name" className="mb-2 block text-[0.85rem] text-snow/75">
        {t.ownLabel[lang]}
      </label>
      <input
        id="own-name"
        autoFocus
        value={ownName}
        maxLength={40}
        onChange={(e) => setOwnName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && ownName.trim() && onChoose(ownName.trim())}
        className="min-h-[3.4rem] w-full rounded-2xl border border-snow/30 bg-transparent px-4 text-[1.05rem] text-snow placeholder:text-snow/60 hover:border-snow/60 focus:border-snow focus:outline-none"
      />
      <button type="button" disabled={!ownName.trim()} onClick={() => onChoose(ownName.trim())} className={`${primary} mt-3`}>
        {t.useOwn[lang]}
      </button>
    </div>
  );

  return (
    <div data-name-step={status}>
      {status === "not_configured" ? (
        <>
          <p className="text-[0.98rem] leading-relaxed text-snow/90">{t.notConnected[lang]}</p>
          {ownField}
          <button type="button" onClick={onSkip} className={`${secondary} mt-2`}>
            {t.skip[lang]}
          </button>
        </>
      ) : own ? (
        ownField
      ) : (
        <>
          <div className="grid min-h-[9.5rem] place-items-center text-center" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              {status === "loading" && !idea ? (
                <m.p key="loading" className="name-thinking text-snow/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {t.thinking[lang]}
                </m.p>
              ) : idea ? (
                <m.div key={idea.name} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.45, ease }}>
                  <p className="text-[0.72rem] tracking-[0.16em] text-snow/60 uppercase">
                    {t.of[lang].replace("{n}", String(at + 1)).replace("{total}", String(Math.max(ideas.length, at + 1)))}
                  </p>
                  <p data-name-idea className="mt-2 font-serif text-[clamp(2.4rem,1.6rem+3vw,3.8rem)] leading-none">
                    {idea.name}
                  </p>
                  <p className="mx-auto mt-3 max-w-[30rem] text-[0.98rem] leading-relaxed text-snow/85">{idea.why}</p>
                </m.div>
              ) : (
                <m.div key="failed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="text-snow/90">{status === "busy" ? t.busy[lang] : t.failed[lang]}</p>
                  {status === "failed" ? (
                    <button type="button" onClick={() => void find(ideas.map((i) => i.name))} className="create-back mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-snow underline-offset-4 hover:underline">
                      <RefreshCw aria-hidden className="size-4" /> {t.retry[lang]}
                    </button>
                  ) : null}
                </m.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button type="button" disabled={!idea} onClick={() => idea && onChoose(idea.name)} className={primary}>
              {t.like[lang]}
            </button>
            <button type="button" disabled={status === "loading" || status === "busy"} onClick={another} className={secondary}>
              <RefreshCw aria-hidden className={`size-4 ${status === "loading" ? "animate-spin motion-reduce:animate-none" : ""}`} />
              {t.another[lang]}
            </button>
          </div>
          <p className="mt-3 text-center text-[0.8rem] text-snow/60">{t.check[lang]}</p>
        </>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="create-back flex items-center gap-1.5 rounded-full px-2 py-2 text-sm text-snow/85 transition-colors hover:text-snow">
          <ArrowLeft aria-hidden className="size-[17px]" strokeWidth={1.8} />
          {createCopy.back[lang]}
        </button>
        {status !== "not_configured" ? (
          <button type="button" onClick={() => setOwn((o) => !o)} className="rounded-full px-2 py-2 text-sm text-snow/85 underline-offset-4 hover:text-snow hover:underline">
            {own ? t.another[lang] : t.own[lang]}
          </button>
        ) : null}
      </div>
    </div>
  );
}
