import type { CSSProperties, ReactNode } from "react";
import type { DesignStyle, SiteType } from "@/lib/site/create";
import { industryWords, siteWords, themes, type Theme } from "@/lib/site/preview";

type Lang = "en" | "tr";

/**
 * A website template dressed for the brand (BrandReveal): one layout per kind of website,
 * the chosen style's colours, type and corners, the industry's words, the brand's name and
 * their own first sentence. Pictures are soft colour fields, not photos. Container queries
 * (`@3xl:`) switch it between the phone and the desktop layout, whatever width it's drawn at.
 * `shown` reveals the sections one by one while the brand is put together (CSS transitions
 * on opacity and transform).
 */
export function SitePreview({
  site,
  style,
  sector,
  name,
  tagline,
  lang,
  shown = 99,
}: {
  site: SiteType;
  style: DesignStyle;
  sector: string;
  name: string;
  tagline: string;
  lang: Lang;
  shown?: number;
}) {
  const t = themes[style];
  const w = industryWords[sector] ?? industryWords.other;
  const vars = {
    "--pv-bg": t.bg,
    "--pv-surface": t.surface,
    "--pv-ink": t.ink,
    "--pv-muted": t.muted,
    "--pv-accent": t.accent,
    "--pv-accent-ink": t.accentInk,
    "--pv-r": `${t.radius}px`,
  } as CSSProperties;
  const head = t.serif ? "font-serif font-normal" : "font-sans font-semibold tracking-[-0.02em]";
  const items = w.items.map((x) => x[lang]);

  const sections: ReactNode[] = [
    <Hero key="hero" t={t} site={site} head={head} name={name} tagline={tagline} kicker={w.kicker[lang]} cta={w.cta[lang]} lang={lang} />,
    site === "ecommerce" ? (
      <Grid key="grid" t={t} head={head} title={siteWords.featured[lang]} items={items} bars />
    ) : site === "portfolio" ? (
      <Gallery key="grid" t={t} head={head} title={siteWords.work[lang]} items={items} />
    ) : (
      <Grid key="grid" t={t} head={head} title={site === "landing" ? siteWords.why[lang] : siteWords.services[lang]} items={items} />
    ),
    <Band
      key="band"
      t={t}
      head={head}
      title={site === "ecommerce" ? w.kicker[lang] : siteWords.contact[lang]}
      cta={site === "ecommerce" ? w.cta[lang] : siteWords.write[lang]}
    />,
  ];

  return (
    <div className="@container min-h-full" style={{ ...vars, background: t.bg, color: t.ink }}>
      <Nav site={site} name={name} head={head} lang={lang} shown={shown > 0} />
      {sections.map((s, i) => (
        <div
          key={i}
          className="transition-[opacity,transform] duration-700 ease-out"
          style={{
            opacity: shown > i + 1 ? 1 : 0,
            transform: shown > i + 1 ? "none" : "translateY(18px)",
          }}
        >
          {s}
        </div>
      ))}
      <footer
        className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-6 text-[13px] transition-opacity duration-700 @3xl:px-14"
        style={{
          borderColor: `color-mix(in srgb, ${t.ink} 12%, transparent)`,
          color: t.muted,
          opacity: shown > 4 ? 1 : 0,
        }}
      >
        <span className={`${head} text-[15px]`} style={{ color: t.ink }}>
          {name}
        </span>
        <span className="flex gap-5">
          {siteWords.nav[site].map((x) => (
            <span key={x.en}>{x[lang]}</span>
          ))}
        </span>
      </footer>
    </div>
  );
}

function Nav({ site, name, head, lang, shown }: { site: SiteType; name: string; head: string; lang: Lang; shown: boolean }) {
  return (
    <header className="flex items-center justify-between gap-4 px-6 py-5 transition-opacity duration-700 @3xl:px-14" style={{ opacity: shown ? 1 : 0 }}>
      <span className={`${head} truncate text-[19px] @3xl:text-[22px]`}>{name}</span>
      <nav className="hidden gap-7 text-[14px] @3xl:flex" style={{ color: "var(--pv-muted)" }}>
        {siteWords.nav[site].map((x) => (
          <span key={x.en}>{x[lang]}</span>
        ))}
      </nav>
      {site === "ecommerce" ? (
        <span
          className="rounded-full border px-3 py-1 text-[13px]"
          style={{
            borderColor: "color-mix(in srgb, var(--pv-ink) 25%, transparent)",
          }}
        >
          {siteWords.cart[lang]} (0)
        </span>
      ) : (
        <span className="flex flex-col gap-1 @3xl:hidden" aria-hidden>
          <i className="block h-[2px] w-5" style={{ background: "var(--pv-ink)" }} />
          <i className="block h-[2px] w-5" style={{ background: "var(--pv-ink)" }} />
        </span>
      )}
    </header>
  );
}

function Picture({ t, i, className = "" }: { t: Theme; i: number; className?: string }) {
  return (
    <div
      className={className}
      style={{
        background: t.pictures[i % t.pictures.length],
        borderRadius: "var(--pv-r)",
      }}
    />
  );
}

function Button({ children }: { children: ReactNode }) {
  return (
    <span
      className="inline-block px-5 py-3 text-[14px] font-medium"
      style={{
        background: "var(--pv-accent)",
        color: "var(--pv-accent-ink)",
        borderRadius: "max(var(--pv-r), 6px)",
      }}
    >
      {children}
    </span>
  );
}

function Hero({
  t,
  site,
  head,
  name,
  tagline,
  kicker,
  cta,
  lang,
}: {
  t: Theme;
  site: SiteType;
  head: string;
  name: string;
  tagline: string;
  kicker: string;
  cta: string;
  lang: Lang;
}) {
  if (site === "booking") {
    return (
      <section className="grid gap-8 px-6 pt-6 pb-12 @3xl:grid-cols-[1.1fr_1fr] @3xl:items-center @3xl:px-14 @3xl:pt-10 @3xl:pb-20">
        <div>
          <p className="text-[13px]" style={{ color: "var(--pv-muted)" }}>
            {kicker}
          </p>
          <h2 className={`${head} mt-3 text-[40px] leading-[1.02] @3xl:text-[68px]`}>{name}</h2>
          <p className="mt-4 max-w-[32rem] text-[16px] leading-relaxed" style={{ color: "var(--pv-muted)" }}>
            {tagline}
          </p>
        </div>
        <div
          className="p-5"
          style={{
            background: "var(--pv-surface)",
            borderRadius: "var(--pv-r)",
          }}
        >
          <p className={`${head} text-[20px]`}>{siteWords.book[lang]}</p>
          {[siteWords.service, siteWords.date, siteWords.time].map((f) => (
            <div
              key={f.en}
              className="mt-3 border px-4 py-3 text-[13px]"
              style={{
                borderColor: "color-mix(in srgb, var(--pv-ink) 15%, transparent)",
                color: "var(--pv-muted)",
                borderRadius: "max(calc(var(--pv-r) * .6), 4px)",
              }}
            >
              {f[lang]}
            </div>
          ))}
          <div className="mt-4">
            <Button>{cta}</Button>
          </div>
        </div>
      </section>
    );
  }
  if (site === "portfolio" || t.dark) {
    // A wide picture with the name over it.
    return (
      <section className="px-6 pt-2 pb-12 @3xl:px-14 @3xl:pb-20">
        <div className="relative overflow-hidden" style={{ borderRadius: "var(--pv-r)" }}>
          <Picture t={t} i={0} className="h-[300px] @3xl:h-[460px]" />
          <div
            className="absolute inset-x-0 bottom-0 p-6 @3xl:p-10"
            style={{
              background: "linear-gradient(transparent, rgba(0,0,0,.55))",
              color: "#fff",
            }}
          >
            <p className="text-[13px] opacity-85">{kicker}</p>
            <h2 className={`${head} mt-2 text-[44px] leading-[1] @3xl:text-[84px]`}>{name}</h2>
            <p className="mt-3 max-w-[36rem] text-[15px] leading-relaxed opacity-90 @3xl:text-[17px]">{tagline}</p>
          </div>
        </div>
        <div className="mt-6">
          <Button>{cta}</Button>
        </div>
      </section>
    );
  }
  return (
    <section className="grid gap-8 px-6 pt-6 pb-12 @3xl:grid-cols-[1.15fr_1fr] @3xl:items-end @3xl:px-14 @3xl:pt-10 @3xl:pb-20">
      <div>
        <p className="text-[13px]" style={{ color: "var(--pv-muted)" }}>
          {kicker}
        </p>
        <h2 className={`${head} mt-3 text-[44px] leading-[1] @3xl:text-[84px]`}>{name}</h2>
        <p className="mt-5 max-w-[32rem] text-[16px] leading-relaxed @3xl:text-[18px]" style={{ color: "var(--pv-muted)" }}>
          {tagline}
        </p>
        <div className="mt-7">
          <Button>{cta}</Button>
        </div>
      </div>
      <Picture t={t} i={0} className="h-[240px] @3xl:h-[380px]" />
    </section>
  );
}

function Grid({ t, head, title, items, bars }: { t: Theme; head: string; title: string; items: string[]; bars?: boolean }) {
  return (
    <section className="px-6 pb-14 @3xl:px-14 @3xl:pb-20">
      <h3 className={`${head} text-[26px] @3xl:text-[34px]`}>{title}</h3>
      <div className="mt-6 grid grid-cols-2 gap-4 @3xl:grid-cols-4 @3xl:gap-6">
        {items.map((x, i) => (
          <div key={x}>
            <Picture t={t} i={i + 1} className="aspect-[4/5]" />
            <p className="mt-3 text-[15px]">{x}</p>
            {/* No prices are made up: a bar stands where theirs will go. */}
            {bars ? (
              <i
                className="mt-2 block h-2 w-14 rounded-full"
                style={{
                  background: "color-mix(in srgb, var(--pv-ink) 15%, transparent)",
                }}
              />
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function Gallery({ t, head, title, items }: { t: Theme; head: string; title: string; items: string[] }) {
  return (
    <section className="px-6 pb-14 @3xl:px-14 @3xl:pb-20">
      <h3 className={`${head} text-[26px] @3xl:text-[34px]`}>{title}</h3>
      <div className="mt-6 grid grid-cols-2 gap-4 @3xl:grid-cols-3 @3xl:gap-6">
        {items.map((x, i) => (
          <div key={x} className={i === 0 ? "col-span-2 @3xl:row-span-2" : ""}>
            <Picture t={t} i={i + 1} className={i === 0 ? "aspect-[4/3] @3xl:aspect-auto @3xl:h-[calc(100%-2.25rem)]" : "aspect-square"} />
            <p className="mt-2 text-[14px]" style={{ color: "var(--pv-muted)" }}>
              {x}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Band({ t, head, title, cta }: { t: Theme; head: string; title: string; cta: string }) {
  return (
    <section className="px-6 pb-14 @3xl:px-14 @3xl:pb-20">
      <div
        className="flex flex-col items-start gap-5 p-8 @3xl:flex-row @3xl:items-center @3xl:justify-between @3xl:p-12"
        style={{ background: "var(--pv-surface)", borderRadius: "var(--pv-r)" }}
      >
        <h3 className={`${head} text-[28px] leading-[1.1] @3xl:text-[40px]`}>{title}</h3>
        <span style={{ color: t.ink }}>
          <Button>{cta}</Button>
        </span>
      </div>
    </section>
  );
}
