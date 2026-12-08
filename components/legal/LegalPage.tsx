"use client";

import { PageHeader } from "@/components/layout/PageHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SmartLink } from "@/components/ui/SmartLink";
import { useLang } from "@/lib/i18n/lang";
import { getLegalDoc, isPublished, legalCopy, legalDocs, type LegalDocId } from "@/lib/site/legal";
import { homeHref } from "@/lib/site/nav";

/**
 * One layout for every legal document (lib/site/legal.ts). While a document isn't published
 * (company facts or the reviewed text still missing) it shows the "being prepared" notice and
 * only the headings it will cover; no draft text is presented as binding.
 */
export function LegalPage({ id }: { id: LegalDocId }) {
  const { lang } = useLang();
  const doc = getLegalDoc(id)!;
  const published = isPublished(doc);
  const c = legalCopy;
  const others = legalDocs.filter((d) => d.id !== id);

  return (
    <div className="min-h-dvh bg-ivory text-ink">
      <PageHeader />
      <main>
        <section aria-labelledby="legal-title" className="bg-cream">
          <div className="mx-auto w-full max-w-[80rem] px-6 pt-[clamp(8.5rem,20vh,12rem)] pb-[clamp(3.5rem,8vw,6rem)] md:px-10">
            <p className="eyebrow flex flex-wrap items-center gap-3">
              <span>{c.eyebrow[lang]}</span>
              {published ? null : (
                <span className="rounded-full border border-line px-3 py-1 text-[0.68rem] tracking-[0.14em]">{c.status[lang]}</span>
              )}
            </p>
            <h1 id="legal-title" className="display-2 mt-5 max-w-[48rem] md:mt-6">
              {doc.title[lang]}
            </h1>
            <p className="lede mt-6 max-w-[40rem]">{doc.purpose[lang]}</p>
          </div>
        </section>

        <div className="mx-auto grid w-full max-w-[80rem] gap-14 px-6 py-[clamp(4rem,9vw,7rem)] md:px-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {published ? (
              <div className="grid gap-12">
                {doc.sections.map((s, i) => (
                  <section key={s.heading.en} aria-labelledby={`legal-s${i}`}>
                    <h2 id={`legal-s${i}`} className="display-3">
                      {s.heading[lang]}
                    </h2>
                    {s.body.map((p, j) => (
                      <p key={j} className="mt-4 max-w-[44rem] leading-relaxed text-ink/80">
                        {p[lang]}
                      </p>
                    ))}
                  </section>
                ))}
              </div>
            ) : (
              <>
                <div role="note" data-legal-state="being-prepared" className="rounded-[1.25rem] border border-ink/45 bg-cream p-6 md:p-8">
                  <p className="display-3">{c.notice[lang]}</p>
                  <p className="mt-4 max-w-[40rem] leading-relaxed text-ink/75">{c.noticeNote[lang]}</p>
                </div>
                <h2 className="eyebrow mt-12">{c.outline[lang]}</h2>
                <ol className="mt-4 divide-y divide-line border-y border-line">
                  {doc.sections.map((s, i) => (
                    <li key={s.heading.en} className="flex gap-6 py-4">
                      <span className="eyebrow w-8 shrink-0 pt-1">{String(i + 1).padStart(2, "0")}</span>
                      <span className="text-[1.05rem]">{s.heading[lang]}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <p className="mt-10">
              <SmartLink href={homeHref("contact")} className="text-link">
                {c.questions[lang]}
              </SmartLink>
            </p>
          </div>
          <nav aria-label={c.others[lang]} className="lg:col-span-3 lg:col-start-10">
            <p className="eyebrow">{c.others[lang]}</p>
            <ul className="mt-4 space-y-2.5">
              {others.map((d) => (
                <li key={d.id}>
                  <SmartLink href={d.route} className="text-link">
                    {d.title[lang]}
                  </SmartLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
