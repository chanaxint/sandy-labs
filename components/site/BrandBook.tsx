import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { SitePreview } from "@/components/site/SitePreview";
import type { SiteType } from "@/lib/site/create";
import { goalsOf, type HookAnswers } from "@/lib/site/hooks";
import { audienceLabels, bookStyle, feels, identityCopy as c, packageFor, type BrandStory } from "@/lib/site/identity";
import { defaultStyle, industryOf, themes } from "@/lib/site/preview";
import type { StartDraft } from "@/lib/site/start";
import { botsHref } from "@/lib/site/nav";

type Lang = "en" | "tr";

/** Where the story stands: being written, written, or their own words standing in (with why). */
export type StoryState = { kind: "loading" } | { kind: "ok"; story: BrandStory } | { kind: "own"; reason: "off" | "failed" };

/**
 * The brand book at the end of the start screen (owner's brief, December 2026: place the brand,
 * not only a website): its logo draft, colours and type, story, vision and positioning (written
 * by the AI from their own words, or their own words when it isn't connected), who it speaks to
 * and how it feels, the website on its template when they asked for one, and the package made
 * from their answers. Drawn in the look of the style they chose (or their feel's), at a fixed
 * width, scaled to the frame by BrandReveal. Container queries (`@3xl:`) set the wide layout.
 */
export function BrandBook({
  draft,
  wishes,
  story,
  lang,
  name,
  fallbackTagline,
  site,
  withSite,
}: {
  draft: StartDraft;
  wishes: HookAnswers;
  story: StoryState;
  lang: Lang;
  name: string;
  fallbackTagline: string;
  site: SiteType;
  withSite: boolean;
}) {
  const style = bookStyle(draft, defaultStyle);
  const t = themes[style];
  const head = t.serif ? "font-serif font-normal" : "font-sans font-semibold tracking-[-0.02em]";
  const feel = feels.find((f) => f.id === draft.feel);
  // What they want: their wishes (their own words too) and "Something else" as the need.
  const wants = [...goalsOf(wishes, lang), ...(draft.needs?.includes("other") && draft.needOther?.trim() ? [draft.needOther.trim()] : [])];
  const ownSite = draft.siteOwn ? (draft.siteOther?.trim() ?? "") : "";
  const ownStyle = draft.styleOwn ? (draft.styleOther?.trim() ?? "") : "";
  const ownFeel = draft.feel === "other" ? (draft.feelOther?.trim() ?? "") : "";
  const aud = audienceLabels(draft, lang);
  const tagline = story.kind === "ok" ? story.story.tagline : fallbackTagline;
  const items = packageFor(draft, wishes, lang);
  const line = `color-mix(in srgb, ${t.ink} 12%, transparent)`;
  const vars = { background: t.bg, color: t.ink } as CSSProperties;

  return (
    <div data-brand-book className="min-h-full" style={vars}>
      {/* The cover: the logo draft and the line under it. */}
      <section className="flex flex-col items-center px-8 pt-16 pb-14 text-center @3xl:pt-24 @3xl:pb-20">
        <Mark name={name} feel={feel?.id} theme={t} head={head} />
        <h2 className={`${head} mt-8 text-[52px] leading-[1] @3xl:text-[96px]`}>{name}</h2>
        <p className="mt-5 max-w-[40rem] text-[18px] leading-relaxed @3xl:text-[22px]" style={{ color: t.muted }}>
          {tagline}
        </p>
        <p className="mt-6 flex gap-4 text-[12px]" style={{ color: t.muted }}>
          <span>{c.logo[lang]}</span>
          {industryOf(draft, lang) ? <span>{industryOf(draft, lang)}</span> : null}
        </p>
      </section>

      <Rule color={line} />
      {/* Colours and type. */}
      <section className="grid gap-10 px-8 py-12 @3xl:grid-cols-2 @3xl:px-16 @3xl:py-16">
        <Block label={c.colours[lang]} muted={t.muted}>
          <div className="mt-4 flex flex-wrap gap-3">
            {[t.bg, t.surface, t.accent, t.ink].map((col, i) => (
              <span key={i} className="size-16 rounded-full border @3xl:size-20" style={{ background: col, borderColor: line }} />
            ))}
            <span className="size-16 rounded-full @3xl:size-20" style={{ background: t.pictures[0] }} />
          </div>
        </Block>
        <Block label={c.type[lang]} muted={t.muted}>
          <p className={`${head} mt-2 text-[80px] leading-none`}>Aa</p>
          <p className="mt-2 text-[14px]" style={{ color: t.muted }}>
            {t.serif ? "Serif" : "Sans"}
          </p>
        </Block>
      </section>

      <Rule color={line} />
      {/* The story, the vision, where it stands. */}
      <section className="grid gap-10 px-8 py-12 @3xl:grid-cols-[1.4fr_1fr] @3xl:gap-16 @3xl:px-16 @3xl:py-16">
        <Block label={c.story[lang]} muted={t.muted}>
          {story.kind === "loading" ? (
            <p className="mt-3 text-[17px]" style={{ color: t.muted }} data-story-state="loading">
              {c.writing[lang]}
            </p>
          ) : story.kind === "ok" ? (
            <div data-story-state="ok" className="mt-3 space-y-4 text-[18px] leading-relaxed @3xl:text-[20px]">
              {story.story.story.split(/\n+/).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ) : (
            <div data-story-state="own" className="mt-3">
              <p className="text-[18px] leading-relaxed @3xl:text-[20px]">{draft.brief.trim() || c.nothingWritten[lang]}</p>
              <p className="mt-4 text-[13px]" style={{ color: t.muted }}>
                {draft.brief.trim() ? `${c.ownWords[lang]}. ` : ""}
                {story.reason === "off" ? c.aiOff[lang] : c.aiFailed[lang]}
              </p>
            </div>
          )}
        </Block>
        <div className="grid content-start gap-8">
          {story.kind === "ok" ? (
            <>
              <Block label={c.vision[lang]} muted={t.muted}>
                <p className={`${head} mt-3 text-[24px] leading-snug @3xl:text-[28px]`}>{story.story.vision}</p>
              </Block>
              <Block label={c.positioning[lang]} muted={t.muted}>
                <p className="mt-3 text-[17px] leading-relaxed">{story.story.positioning}</p>
              </Block>
            </>
          ) : null}
          {aud.length ? (
            <Block label={c.speaksTo[lang]} muted={t.muted}>
              <Chips items={aud} line={line} />
            </Block>
          ) : null}
          {wants.length ? (
            <Block label={c.wants[lang]} muted={t.muted}>
              <Chips items={wants} line={line} />
            </Block>
          ) : null}
          {feel || ownFeel ? (
            <Block label={c.feelsLike[lang]} muted={t.muted}>
              <Chips items={[feel ? `${feel.label[lang]}, ${feel.note[lang].toLocaleLowerCase(lang)}` : ownFeel]} line={line} />
            </Block>
          ) : null}
        </div>
      </section>

      {withSite ? (
        <>
          <Rule color={line} />
          {/* The website, on its template. */}
          <section className="px-8 py-12 @3xl:px-16 @3xl:py-16">
            <Block label={c.website[lang]} muted={t.muted}>
              <div className="mt-5 overflow-hidden border" style={{ borderColor: line, borderRadius: Math.max(t.radius, 10) }}>
                <SitePreview site={site} style={style} sector={draft.sector ?? "other"} name={name} tagline={tagline} lang={lang} />
              </div>
              {ownSite || ownStyle ? (
                <p data-own-site className="mt-4 text-[14px] leading-relaxed" style={{ color: t.muted }}>
                  {ownSite ? `${c.ownSite[lang]}: “${ownSite}”. ` : ""}
                  {ownStyle ? `${c.ownStyle[lang]}: “${ownStyle}”. ` : ""}
                  {c.ownSiteNote[lang]}
                </p>
              ) : null}
            </Block>
          </section>
        </>
      ) : null}

      {items.length ? (
        <>
          <Rule color={line} />
          {/* The package made from their answers. */}
          <section data-brand-package className="px-8 py-12 @3xl:px-16 @3xl:py-16">
            <div className="p-6 @3xl:p-10" style={{ background: t.surface, borderRadius: Math.max(t.radius, 12) }}>
              <p className={`${head} text-[30px] @3xl:text-[40px]`}>{c.package[lang]}</p>
              <ul className="mt-6 grid gap-3 @3xl:grid-cols-2">
                {items.map((it) => (
                  <li key={it.id + it.name} data-package-item={it.id} data-suggested={it.suggested || undefined} className="flex items-start gap-3 text-[16px] leading-snug">
                    <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full text-[11px]" style={{ background: t.accent, color: t.accentInk }}>
                      ✓
                    </span>
                    <span>
                      {it.name}
                      {it.suggested ? (
                        <span className="ml-2 text-[12px]" style={{ color: t.muted }}>
                          ({c.suggested[lang]})
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-[13px]" style={{ color: t.muted }}>
                {c.packageNote[lang]}
              </p>
              {/* Their bots last: the work that runs while they sleep, on the bots page (their picks first). */}
              {items.some((it) => it.id === "automation" || it.id.startsWith("bot:")) ? (
                <Link
                  href={botsHref}
                  data-watch-bots
                  className="mt-6 inline-flex items-center gap-2 px-6 py-3 text-[15px] font-medium transition-opacity hover:opacity-85"
                  style={{ background: t.accent, color: t.accentInk, borderRadius: 999 }}
                >
                  {c.watchBots[lang]}
                  <span aria-hidden>→</span>
                </Link>
              ) : null}
            </div>
          </section>
        </>
      ) : null}
      <p className="px-8 pb-10 text-center text-[12px]" style={{ color: t.muted }}>
        {c.draftNote[lang]}
      </p>
    </div>
  );
}

/** The logo draft: the name's first letter in a shape that fits how the brand should feel. */
function Mark({ name, feel, theme, head }: { name: string; feel?: string; theme: (typeof themes)["modern"]; head: string }) {
  const shape: Record<string, string> = {
    warm: "rounded-[38%_62%_55%_45%/45%_45%_55%_55%]",
    trust: "rounded-[28%]",
    bold: "rounded-[14%] rotate-[-6deg]",
    calm: "rounded-full",
    premium: "rounded-full ring-1 ring-offset-8",
    playful: "rounded-[60%_40%_55%_45%/50%_60%_40%_50%]",
  };
  return (
    <span
      className={`grid size-32 place-items-center text-[64px] @3xl:size-40 @3xl:text-[80px] ${head} ${shape[feel ?? ""] ?? "rounded-full"}`}
      style={{ background: theme.accent, color: theme.accentInk, ["--tw-ring-color" as string]: theme.accent, ["--tw-ring-offset-color" as string]: theme.bg }}
    >
      {name.charAt(0).toLocaleUpperCase("tr")}
    </span>
  );
}

const Rule = ({ color }: { color: string }) => <hr className="mx-8 border-0 border-t @3xl:mx-16" style={{ borderColor: color }} />;

function Block({ label, muted, children }: { label: string; muted: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[13px]" style={{ color: muted }}>
        {label}
      </p>
      {children}
    </div>
  );
}

function Chips({ items, line }: { items: string[]; line: string }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {items.map((x) => (
        <span key={x} className="rounded-full border px-3.5 py-1.5 text-[14px]" style={{ borderColor: line }}>
          {x}
        </span>
      ))}
    </div>
  );
}
