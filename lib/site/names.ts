/**
 * "I need a name": brand name ideas at the end of the start flow, from the visitor's own
 * answers (industry, what they wrote about the brand). Shared by the API route
 * (app/api/name-ideas) and the step (components/site/NameStep.tsx).
 */
import { z } from "zod";
import type { Localized } from "@/lib/i18n/types";

export const nameIdea = z.object({
  name: z.string().min(1).max(40),
  /** Why it fits, in one short line, in the visitor's language. */
  why: z.string().min(1).max(160),
});
export type NameIdea = z.infer<typeof nameIdea>;
export const nameIdeas = z.object({ ideas: z.array(nameIdea).min(1).max(8) });

export const nameRequest = z.object({
  industry: z.string().trim().max(80).default(""),
  brief: z.string().trim().max(4000).default(""),
  lang: z.enum(["en", "tr"]).default("tr"),
  /** Names already shown: never offered again. */
  exclude: z.array(z.string().max(40)).max(40).default([]),
});
export type NameRequest = z.infer<typeof nameRequest>;

export const nameCopy = {
  title: { en: "A name for your brand.", tr: "Markanız için bir isim." },
  thinking: { en: "Finding names that fit your brand…", tr: "Markanıza yakışan isimleri arıyoruz…" },
  like: { en: "I like this name", tr: "Bu ismi beğendim" },
  another: { en: "Show another", tr: "Başka bir isim" },
  own: { en: "I'll write my own", tr: "Kendim yazacağım" },
  ownLabel: { en: "Your brand's name", tr: "Markanızın adı" },
  useOwn: { en: "Use this name", tr: "Bu ismi kullan" },
  skip: { en: "Continue without a name", tr: "İsimsiz devam et" },
  of: { en: "Idea {n} of {total}", tr: "{n}. öneri / {total}" },
  check: {
    en: "Before you decide, check that the name is free as a trademark and a domain.",
    tr: "Karar vermeden önce ismin marka tescili ve alan adı olarak boşta olduğunu kontrol edin.",
  },
  notConnected: {
    en: "Name ideas open when our assistant is connected. Write a name yourself, or continue and we'll find one together.",
    tr: "İsim önerileri asistanımız bağlandığında açılacak. İsmi kendiniz yazabilir ya da devam edip birlikte bulabiliriz.",
  },
  failed: { en: "We couldn't find names just now. Try again in a moment.", tr: "Şu an isim bulamadık. Birazdan tekrar deneyin." },
  retry: { en: "Try again", tr: "Tekrar dene" },
  busy: { en: "Too many tries for now. Write a name yourself, or try again later.", tr: "Şimdilik çok fazla deneme yapıldı. İsmi kendiniz yazın ya da sonra tekrar deneyin." },
} satisfies Record<string, Localized>;
