"use client";

import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, domMax, LazyMotion, m, MotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { initialAnswer, SetupField, summary } from "@/components/bots/SetupFields";
import { clearSetup, loadSetup, saveSetup } from "@/lib/bots/setup/store";
import { answered, problem, type Answer, type Answers, type BotSetup } from "@/lib/bots/setup/types";
import { useLang } from "@/lib/i18n/lang";
import { dreamVideo } from "@/lib/site/create";
import type { Localized } from "@/lib/i18n/types";

const ease = [0.22, 1, 0.36, 1] as const;

const t = {
  start: { en: "Start", tr: "Başla" },
  minutes: { en: "About {n} minutes. Your answers are saved as you go.", tr: "Yaklaşık {n} dakika. Cevaplarınız her adımda kaydedilir." },
  next: { en: "Continue", tr: "Devam" },
  skip: { en: "Skip", tr: "Geç" },
  back: { en: "Back", tr: "Geri" },
  step: { en: "{n} of {total}", tr: "{n} / {total}" },
  reviewTitle: { en: "Here's what you told us.", tr: "Bize anlattıklarınız." },
  reviewBody: { en: "Check it once. You can change any answer later.", tr: "Bir kez göz atın. Her cevabı sonradan da değiştirebilirsiniz." },
  edit: { en: "Edit", tr: "Düzenle" },
  finish: { en: "Save setup", tr: "Kurulumu kaydet" },
  doneTitle: { en: "Setup saved.", tr: "Kurulum kaydedildi." },
  doneLocal: {
    en: "It is saved on this device. Once your account is connected, your assistant is tried and switched on from here.",
    tr: "Bu cihazda kaydedildi. Hesabınız bağlandığında asistanınız buradan denenip açılacak.",
  },
  again: { en: "Start over", tr: "Baştan başla" },
  settings: { en: "Settings the bot engine receives", tr: "Bot motoruna gidecek ayarlar" },
  close: { en: "Close", tr: "Kapat" },
} satisfies Record<string, Localized>;

type Screen = { kind: "intro" } | { kind: "q"; id: string } | { kind: "review" } | { kind: "done" };

/**
 * A bot's setup, one question per screen (docs/business-bots-platform.md): a thin progress
 * line, Back, Skip for optional questions, and the question filling the screen. A single
 * choice moves on by itself once tapped; everything else with Continue (or Enter).
 * Answers are saved after every change (lib/bots/setup/store.ts). Motion owns the screens'
 * enter and exit and the progress line; reduced motion turns the slide into a fade.
 */
export function SetupFlow({
  setup,
  accent,
  showSettings = false,
  known = [],
  greeting,
  dream = false,
  review = true,
  exitHref,
  seed,
  onFinish,
  done,
}: {
  setup: BotSetup;
  accent: { base: string; soft: string };
  showSettings?: boolean;
  /** A way out of the flow (top right). */
  exitHref?: string;
  /** Answers to start from when nothing is saved for this flow yet (e.g. a bot set up before). */
  seed?: () => Answers;
  /** The setup is saved (the end screen comes). */
  onFinish?: (answers: Answers) => void;
  /** The end screen's own content, in place of the default note. */
  done?: (answers: Answers) => ReactNode;
  /** Questions answered elsewhere (the start screen): skipped while answered, still in the review. */
  known?: string[];
  /** On the first screen, under its words: what we already know (from `known`). */
  greeting?: (answers: Answers) => ReactNode;
  /** The start screen's look: its video behind, the answers in a glass box (owner's brief). */
  dream?: boolean;
  /** A review screen before the end; without it the last answer saves the setup (owner's brief). */
  review?: boolean;
}) {
  const { lang } = useLang();
  const [answers, setAnswers] = useState<Answers>({});
  const [screen, setScreen] = useState<Screen>({ kind: "intro" });
  const [dir, setDir] = useState<1 | -1>(1);
  const [loaded, setLoaded] = useState(false);
  /** Continue was pressed on a wrong answer: its message shows (until the screen changes). */
  const [tried, setTried] = useState(false);
  /** The latest answers and screen, for a move that runs a moment after a tap (onPicked). */
  const now = useRef({ answers, screen });
  useEffect(() => {
    now.current = { answers, screen };
  });

  // Read the saved answers once on the client (the server can't know them).
  useEffect(() => {
    const d = loadSetup(setup.bot);
    // What we already know (`seed`) fills every answer the saved draft left empty, also in a draft
    // saved before it was known (an older visit).
    const kept = Object.fromEntries(Object.entries(d.answers).filter(([, v]) => !(typeof v === "string" && v.trim() === "")));
    const merged: Answers = seed ? { ...seed(), ...kept } : d.answers;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAnswers(merged);
    const atKnown = (id: string) => {
      const q = setup.questions.find((x) => x.id === id);
      return known.includes(id) && !!q && answered(q, merged[id]);
    };
    if (d.done) setScreen({ kind: "done" });
    else if (d.at === "review") {
      const last = setup.questions.filter((q) => (!q.showIf || q.showIf(merged)) && !atKnown(q.id)).at(-1);
      setScreen(review || !last ? { kind: "review" } : { kind: "q", id: last.id });
    }
    else if (d.at && !atKnown(d.at)) setScreen({ kind: "q", id: d.at });
    else if (d.at) {
      // Left on a question we now know the answer to: on from the next one.
      const shown = setup.questions.filter((q) => (!q.showIf || q.showIf(merged)) && !atKnown(q.id));
      const from = setup.questions.findIndex((q) => q.id === d.at);
      const after = shown.find((q) => setup.questions.indexOf(q) > from);
      setScreen(after ? { kind: "q", id: after.id } : { kind: "review" });
    }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per flow
  }, [setup.bot]);

  /** The questions on the way: not answered elsewhere (unless being edited), and relevant. */
  const flowOf = (a: Answers, s: Screen) =>
    setup.questions.filter(
      (q) => (!q.showIf || q.showIf(a)) && (!(known.includes(q.id) && answered(q, a[q.id])) || (s.kind === "q" && s.id === q.id)),
    );
  const visible = flowOf(answers, screen);
  const all = useMemo(() => setup.questions.filter((q) => !q.showIf || q.showIf(answers)), [setup.questions, answers]);
  const index = screen.kind === "q" ? visible.findIndex((q) => q.id === screen.id) : -1;
  const question = index >= 0 ? visible[index] : undefined;

  useEffect(() => {
    if (!loaded) return;
    const at = screen.kind === "q" ? screen.id : screen.kind === "review" ? "review" : null;
    saveSetup(setup.bot, { answers, at, done: screen.kind === "done" });
  }, [answers, screen, loaded, setup.bot]);

  const value = (id: string): Answer | undefined => {
    if (id in answers) return answers[id];
    const q = setup.questions.find((x) => x.id === id);
    return q ? initialAnswer(q) : undefined;
  };
  const setValue = (id: string, v: Answer) => setAnswers((a) => ({ ...a, [id]: v }));

  const goTo = (s: Screen, d: 1 | -1) => {
    setTried(false);
    setDir(d);
    setScreen(s);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  const next = () => {
    const { answers: a, screen: s } = now.current;
    const shown = flowOf(a, s);
    if (s.kind === "intro") return goTo(shown[0] ? { kind: "q", id: shown[0].id } : { kind: "review" }, 1);
    if (s.kind !== "q") return;
    const at = shown.findIndex((q) => q.id === s.id);
    const q = shown[at];
    // A wrong answer (letters in a phone number) stays here, its message shown.
    if (q && problem(q, a[q.id])) return setTried(true);
    // Keep the shown default (e.g. the preset multi choice) as an answer once passed.
    let final = a;
    if (q && !(q.id in a)) {
      const v = initialAnswer(q);
      if (v !== undefined) {
        setValue(q.id, v);
        final = { ...a, [q.id]: v };
      }
    }
    const after = shown[at + 1];
    if (after) return goTo({ kind: "q", id: after.id }, 1);
    if (review) return goTo({ kind: "review" }, 1);
    onFinish?.(final);
    goTo({ kind: "done" }, 1);
  };
  const back = () => {
    if (screen.kind === "review") return goTo({ kind: "q", id: visible[visible.length - 1].id }, -1);
    if (screen.kind !== "q") return;
    goTo(index > 0 ? { kind: "q", id: visible[index - 1].id } : { kind: "intro" }, -1);
  };
  // Continue needs an answer; an optional question left empty is passed with Skip alone, so an
  // empty field is never taken as an answer.
  const canGo = question ? answered(question, value(question.id)) : true;
  const wrong = question ? problem(question, answers[question.id]) : null;

  const total = visible.length;
  const progress = screen.kind === "intro" ? 0 : screen.kind === "q" ? (index + 1) / (total + 1) : 1;
  const style = (dream ? { "--accent": "#f2c18d", "--accent-soft": "rgb(242 193 141 / 0.16)" } : { "--accent": accent.base, "--accent-soft": accent.soft }) as CSSProperties;

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">
        <div style={style} data-setup-theme={dream ? "dream" : "light"} className={dream ? "setup-dream relative min-h-dvh text-snow" : "min-h-dvh bg-ivory text-ink"}>
          {dream ? (
            <div aria-hidden className="fixed inset-0 -z-0">
              <video className="absolute inset-0 size-full object-cover" poster={dreamVideo.poster} autoPlay muted loop playsInline preload="auto">
                {dreamVideo.sources.map((v) => (
                  <source key={v.src} src={v.src} type={v.type} media={v.media} />
                ))}
              </video>
              <div className="dream-shade absolute inset-0" />
              <div className="absolute inset-0 bg-[#0a1624]/35" />
            </div>
          ) : null}
          {/* The bar: back, the progress line, skip. */}
          <div className={`sticky top-0 z-20 ${dream ? "" : "bg-ivory/90 backdrop-blur-sm"}`}>
            <div className="mx-auto flex h-16 max-w-[44rem] items-center gap-4 px-5">
              <button
                type="button"
                onClick={back}
                disabled={screen.kind === "intro" || screen.kind === "done"}
                aria-label={t.back[lang]}
                className="grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:invisible"
              >
                <ArrowLeft className="size-5" />
              </button>
              <div
                className={`h-1.5 flex-1 overflow-hidden rounded-full ${dream ? "bg-snow/20" : "bg-ink/10"}`}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={Math.max(0, index + 1)}
                aria-label={screen.kind === "q" ? t.step[lang].replace("{n}", String(index + 1)).replace("{total}", String(total)) : undefined}
              >
                <m.div
                  className="h-full origin-left rounded-full bg-[var(--accent)]"
                  initial={false}
                  animate={{ scaleX: progress }}
                  transition={{ duration: 0.5, ease }}
                />
              </div>
              <span className={`w-16 shrink-0 text-right text-[0.88rem] whitespace-nowrap tabular-nums ${dream ? "text-snow/75" : "text-stone"}`}>
                {screen.kind === "q" ? t.step[lang].replace("{n}", String(index + 1)).replace("{total}", String(total)) : ""}
              </span>
              {exitHref ? (
                <Link
                  href={exitHref}
                  aria-label={t.close[lang]}
                  data-setup-close
                  className="grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                >
                  <X className="size-5" />
                </Link>
              ) : null}
            </div>
          </div>

          <div className="relative mx-auto max-w-[44rem] px-5 pt-[clamp(1.5rem,6vh,4rem)] pb-36">
            {loaded ? (
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <m.section
                  key={screen.kind === "q" ? screen.id : screen.kind}
                  custom={dir}
                  initial={{ opacity: 0, y: 28 * dir }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -18 * dir }}
                  transition={{ duration: 0.38, ease }}
                  aria-labelledby="setup-question"
                >
                  {screen.kind === "intro" ? (
                    <Intro setup={setup} onStart={next} extra={greeting?.(answers)} />
                  ) : screen.kind === "q" && question ? (
                    <QuestionScreen
                      key={question.id}
                      q={question}
                      answers={answers}
                      value={value(question.id)}
                      setValue={(v) => setValue(question.id, v)}
                      onNext={next}
                      canGo={canGo}
                      dream={dream}
                      error={tried && wrong ? wrong[lang] : null}
                    />
                  ) : screen.kind === "review" ? (
                    <Review
                      title={setup.review?.[lang] ?? t.reviewTitle[lang]}
                      visible={all}
                      value={value}
                      onEdit={(id) => goTo({ kind: "q", id }, -1)}
                      onFinish={() => {
                        onFinish?.(answers);
                        goTo({ kind: "done" }, 1);
                      }}
                    />
                  ) : (
                    <Done
                      onAgain={() => {
                        clearSetup(setup.bot);
                        setAnswers({});
                        goTo({ kind: "intro" }, -1);
                      }}
                      settings={showSettings ? setup.toSettings(answers, lang) : null}
                    >
                      {done?.(answers)}
                    </Done>
                  )}
                </m.section>
              </AnimatePresence>
            ) : null}
          </div>

          {/* Continue / Skip, at the bottom where a thumb reaches it. */}
          {screen.kind === "q" && question ? (
            <div
              className={`fixed inset-x-0 bottom-0 z-20 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] ${
                dream ? "bg-gradient-to-t from-[#0a1624]/80 via-[#0a1624]/40 to-transparent" : "bg-gradient-to-t from-ivory via-ivory to-ivory/0"
              }`}
            >
              <div className="mx-auto flex max-w-[44rem] items-center gap-3 px-5">
                {question.optional && !answered(question, value(question.id)) ? (
                  <button
                    type="button"
                    data-setup-skip
                    onClick={next}
                    className={`rounded-full px-5 py-4 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${dream ? "text-snow/75 hover:text-snow" : "text-stone hover:text-ink"}`}
                  >
                    {question.skip?.[lang] ?? t.skip[lang]}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={next}
                  disabled={!canGo}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-full py-4 text-[1.05rem] font-medium transition-opacity ${dream ? "bg-snow text-[#0f1e2c]" : "bg-ink text-ivory"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-30`}
                >
                  {t.next[lang]} <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}

function Title({ children }: { children: string }) {
  return (
    <h1 id="setup-question" className="setup-title font-serif text-[clamp(2rem,1.5rem+2.2vw,3.1rem)] leading-[1.06] tracking-[-0.01em] text-balance">
      {children}
    </h1>
  );
}

function Intro({ setup, onStart, extra }: { setup: BotSetup; onStart: () => void; extra?: ReactNode }) {
  const { lang } = useLang();
  return (
    <div className="pt-[clamp(1rem,8vh,5rem)]">
      <p className="mb-4 text-[0.98rem] text-[var(--accent)]">{setup.name[lang]}</p>
      <Title>{setup.intro.title[lang]}</Title>
      <p className="mt-5 max-w-[36rem] text-[1.1rem] leading-relaxed text-ink/75">{setup.intro.body[lang]}</p>
      {extra}
      <p className="mt-3 text-stone">{t.minutes[lang].replace("{n}", String(setup.intro.minutes))}</p>
      <button
        type="button"
        data-autofocus
        onClick={onStart}
        className="mt-10 inline-flex items-center gap-2 rounded-full bg-ink px-8 py-4 text-[1.05rem] font-medium text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        {t.start[lang]} <ArrowRight className="size-4" />
      </button>
    </div>
  );
}

function QuestionScreen({
  q,
  answers,
  value,
  setValue,
  onNext,
  canGo,
  dream = false,
  error,
}: {
  dream?: boolean;
  /** What is wrong with the typed answer, once Continue was pressed. */
  error?: string | null;
  q: BotSetup["questions"][number];
  answers: Answers;
  value: Answer | undefined;
  setValue: (v: Answer) => void;
  onNext: () => void;
  canGo: boolean;
}) {
  const { lang } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);

  // Focus the screen's own field (or its chosen answer) as it comes in.
  useEffect(() => {
    const own = box.current?.querySelector<HTMLElement>("[data-autofocus]");
    const radios = box.current?.querySelectorAll<HTMLInputElement>("input[type=radio]");
    const chosen = radios && [...radios].find((r) => r.checked);
    (own ?? chosen ?? radios?.[0])?.focus({ preventScroll: true });
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  return (
    <div ref={box}>
      {q.group ? (
        <p data-setup-group className="mb-3 text-[0.95rem] text-[var(--accent)]">
          {q.group[lang]}
        </p>
      ) : null}
      <Title>{q.title[lang]}</Title>
      {q.help ? <p className="mt-3 max-w-[36rem] text-[1.02rem] text-stone">{q.help[lang]}</p> : null}
      <div className={dream ? "dream-box mt-8 rounded-[1.75rem] p-3 md:p-4" : "mt-8"}>
        <SetupField
          q={q}
          value={value}
          answers={answers}
          onChange={setValue}
          onPicked={() => {
            // Let the tap show as chosen, then move on.
            if (timer.current) window.clearTimeout(timer.current);
            timer.current = window.setTimeout(onNext, 280);
          }}
          onEnter={() => canGo && onNext()}
        />
      </div>
      {error ? (
        <p data-setup-error role="alert" className="setup-error mt-3 text-[1rem] text-[#c2410c]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Review({
  title,
  visible,
  value,
  onEdit,
  onFinish,
}: {
  title: string;
  visible: BotSetup["questions"];
  value: (id: string) => Answer | undefined;
  onEdit: (id: string) => void;
  onFinish: () => void;
}) {
  const { lang } = useLang();
  return (
    <div>
      <Title>{title}</Title>
      <p className="mt-3 text-[1.02rem] text-stone">{t.reviewBody[lang]}</p>
      <dl className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white">
        {visible.map((q) => (
          <div key={q.id} className="flex items-start gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <dt className="text-[0.9rem] text-stone">
                {q.group ? <span className="text-[var(--accent)]">{q.group[lang]} · </span> : null}
                {q.title[lang]}
              </dt>
              <dd className="mt-1 text-[1.02rem] break-words">{summary(q, value(q.id), lang)}</dd>
            </div>
            <button
              type="button"
              onClick={() => onEdit(q.id)}
              className="shrink-0 rounded-full px-3 py-1.5 text-[0.92rem] text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              aria-label={`${t.edit[lang]}: ${q.title[lang]}`}
            >
              {t.edit[lang]}
            </button>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={onFinish}
        className="mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-ink py-4 text-[1.05rem] font-medium text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        {t.finish[lang]}
      </button>
    </div>
  );
}

function Done({ onAgain, settings, children }: { onAgain: () => void; settings: Record<string, unknown> | null; children?: ReactNode }) {
  const { lang } = useLang();
  return (
    <div className="pt-[clamp(1rem,8vh,5rem)]">
      <span className="setup-done-mark pick-in mb-6 grid size-14 place-items-center rounded-full bg-[var(--accent)] text-ivory">
        <Check className="size-7" strokeWidth={2.5} />
      </span>
      <Title>{t.doneTitle[lang]}</Title>
      {children ?? <p className="mt-4 max-w-[34rem] text-[1.08rem] leading-relaxed text-ink/75">{t.doneLocal[lang]}</p>}
      <button type="button" onClick={onAgain} className="mt-8 rounded-full border border-line px-5 py-3 text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
        {t.again[lang]}
      </button>
      {settings ? (
        <details className="mt-10 rounded-2xl border border-line bg-white p-4">
          <summary className="cursor-pointer text-stone">{t.settings[lang]}</summary>
          <pre className="mt-3 overflow-x-auto text-[0.8rem] leading-relaxed">{JSON.stringify(settings, null, 2)}</pre>
        </details>
      ) : null}
    </div>
  );
}
