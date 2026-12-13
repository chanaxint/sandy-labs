/**
 * One setup flow for several bots (a set from the bots page, or the set they built): the
 * business questions every bot opens with are asked once, then each bot's own questions follow
 * under its name, their ids prefixed `<bot>.`. `split` hands each bot its own answers (the
 * shared ones included), in the shape its `toSettings` reads, so a set's answers become each
 * bot's settings, exactly as a single bot's flow would give them.
 */
import { botSetups } from "@/lib/bots/setup";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { Answers, BotSetup, Question } from "@/lib/bots/setup/types";
import type { Localized } from "@/lib/i18n/types";

const shared = new Set(sharedQuestions.map((q) => q.id));
const business: Localized = { en: "Your business", tr: "İşletmeniz" };

/** The bots that have a setup, in the order given, each once. */
export function setupBots(ids: string[]): string[] {
  return ids.filter((id, i) => botSetups[id] && ids.indexOf(id) === i);
}

/** Each bot's own answers: the shared ones plus its own, without the prefix. */
export function split(bots: string[], a: Answers): Record<string, Answers> {
  const common = Object.fromEntries(Object.entries(a).filter(([k]) => shared.has(k)));
  return Object.fromEntries(
    bots.map((bot) => {
      const own = Object.entries(a)
        .filter(([k]) => k.startsWith(`${bot}.`))
        .map(([k, v]) => [k.slice(bot.length + 1), v]);
      return [bot, { ...common, ...Object.fromEntries(own) }];
    }),
  );
}

/** The reverse of `split`: one set's answers from each bot's saved ones (shared ones once). */
export function join(bots: string[], each: Record<string, Answers>): Answers {
  const out: Answers = {};
  for (const bot of bots) {
    for (const [k, v] of Object.entries(each[bot] ?? {})) {
      if (shared.has(k)) {
        if (!(k in out)) out[k] = v;
      } else out[`${bot}.${k}`] = v;
    }
  }
  return out;
}

export function combineSetups(ids: string[]): BotSetup & { bots: string[] } {
  const bots = setupBots(ids);
  const own = (bot: string): Question[] =>
    botSetups[bot].questions
      .filter((q) => !shared.has(q.id))
      .map((q) => {
        const scoped = (a: Answers) => split([bot], a)[bot];
        const base = { ...q, id: `${bot}.${q.id}`, group: botSetups[bot].name, showIf: q.showIf ? (a: Answers) => q.showIf!(scoped(a)) : undefined };
        return (q.kind === "faq" ? { ...base, suggest: (a: Answers) => q.suggest(scoped(a)) } : base) as Question;
      });
  const names = (lang: "en" | "tr") => bots.map((b) => botSetups[b].name[lang]);
  const minutes = bots.reduce((n, b) => n + botSetups[b].intro.minutes, 0) - Math.max(0, bots.length - 1);
  return {
    bot: `set:${bots.join("+")}`,
    bots,
    name: { en: bots.length === 1 ? botSetups[bots[0]].name.en : "Your bots", tr: bots.length === 1 ? botSetups[bots[0]].name.tr : "Botlarınız" },
    intro:
      bots.length === 1
        ? botSetups[bots[0]].intro
        : {
            title: { en: "Let's set up your bots.", tr: "Botlarınızı kuralım." },
            body: {
              en: `First a few words about your business, asked once for all of them; then each bot's own questions: ${names("en").join(", ")}.`,
              tr: `Önce işletmeniz hakkında birkaç soru, hepsi için bir kez; sonra her botun kendi soruları: ${names("tr").join(", ")}.`,
            },
            minutes,
          },
    review: bots.length === 1 ? botSetups[bots[0]].review : { en: "Here's what your bots will know.", tr: "Botlarınız bunları bilecek." },
    questions: [...sharedQuestions.map((q) => ({ ...q, group: business })), ...bots.flatMap(own)],
    toSettings: (a, lang) => {
      const each = split(bots, a);
      return Object.fromEntries(bots.map((b) => [b, botSetups[b].toSettings(each[b], lang)]));
    },
  };
}
