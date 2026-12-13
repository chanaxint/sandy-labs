/**
 * The weekly report's setup. Its answers become the engine's `rapor.yaml` shape: whose report
 * it is, how often and when it arrives, to whom, and the drop that sets off an alert. The sales
 * and expense file is uploaded (and its columns matched) once the workspace opens. Key names
 * follow the draft in docs/business-bots-platform.md.
 */
import { list, num, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const dayTr: Record<string, string> = { mon: "Pazartesi", tue: "Salı", wed: "Çarşamba", thu: "Perşembe", fri: "Cuma" };

export const reportsSetup: BotSetup = {
  bot: "reports",
  name: { en: "Weekly report", tr: "Haftalık rapor" },
  intro: {
    title: { en: "Let's have your week on one page.", tr: "Haftanız tek sayfada önünüze gelsin." },
    body: {
      en: "From your sales and expense files it writes a short report with charts and a plain comment: what rose, what fell, what to look at. It arrives by e-mail on the day you pick.",
      tr: "Satış ve gider dosyalarınızdan grafikli, kısa yorumlu bir rapor çıkarır: ne arttı, ne düştü, neye bakmalı. Seçtiğiniz gün e-postanıza gelir.",
    },
    minutes: 2,
  },
  review: { en: "Here's how your report will arrive.", tr: "Raporunuz böyle gelecek." },
  questions: [
    ...sharedQuestions,
    {
      id: "reader",
      kind: "text",
      title: { en: "Who reads the report?", tr: "Raporu kim okuyacak?" },
      help: { en: "It's written for them.", tr: "Ona göre yazılır." },
      placeholder: { en: "e.g. Ayşe Hanım, the owner", tr: "ör. Ayşe Hanım, işletme sahibi" },
    },
    {
      id: "every",
      kind: "choice",
      title: { en: "How often?", tr: "Ne sıklıkla gelsin?" },
      options: [
        { id: "weekly", label: { en: "Every week", tr: "Her hafta" } },
        { id: "monthly", label: { en: "Every month", tr: "Her ay" }, hint: { en: "On the first working day.", tr: "Ayın ilk iş günü." } },
      ],
    },
    {
      id: "day",
      kind: "choice",
      title: { en: "Which morning should it arrive?", tr: "Hangi sabah gelsin?" },
      showIf: (a) => a.every !== "monthly",
      options: [
        { id: "mon", label: { en: "Monday", tr: "Pazartesi" } },
        { id: "tue", label: { en: "Tuesday", tr: "Salı" } },
        { id: "fri", label: { en: "Friday", tr: "Cuma" } },
      ],
    },
    {
      id: "to",
      check: "email",
      kind: "list",
      title: { en: "Which e-mail addresses should get it?", tr: "Hangi e-posta adreslerine gitsin?" },
      placeholder: { en: "name@yourbusiness.com", tr: "ad@isletmeniz.com" },
    },
    {
      id: "alert",
      kind: "number",
      title: { en: "Warn me when a product's sales drop by more than…", tr: "Bir ürünün satışı şu kadar düşerse uyarsın…" },
      help: { en: "Compared with the period before. 0: no warnings.", tr: "Bir önceki döneme göre. 0: uyarı yok." },
      unit: { en: "TL", tr: "TL" },
      min: 0,
      max: 1000000,
      step: 1000,
      initial: 5000,
    },
    {
      id: "source",
      kind: "multi",
      title: { en: "Where do your sales and expenses come from?", tr: "Satış ve giderleriniz nereden gelecek?" },
      defaults: ["excel"],
      options: [
        { id: "excel", label: { en: "An Excel I upload", tr: "Yüklediğim bir Excel" }, hint: { en: "We match its columns with you once.", tr: "Sütunlarını bir kez birlikte eşleştiririz." } },
        { id: "parasut", label: { en: "Paraşüt", tr: "Paraşüt" }, soon: true },
        { id: "sheets", label: { en: "Google Sheets", tr: "Google Sheets" }, soon: true },
      ],
    },
  ],
  toSettings(a) {
    const every = str(a, "every") || "weekly";
    return {
      firma: { ad: str(a, "name") },
      okuyucu: str(a, "reader"),
      siklik: every === "monthly" ? "aylik" : "haftalik",
      gun: every === "monthly" ? "ayin_ilk_is_gunu" : dayTr[str(a, "day")] ?? "Pazartesi",
      alicilar: list(a, "to"),
      dusus_uyari_tl: num(a, "alert", 5000),
      kaynak: list(a, "source"),
    };
  },
};
