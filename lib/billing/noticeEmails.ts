/**
 * Two e-mails about a brand's bots, sent once each by the hourly sweep (lib/data/notices.ts,
 * migration 0015): the month's limit nearly used, and a plan paid by hand ending in three days.
 * Plain text, in the reader's language; only what is true (the numbers, the date, what happens
 * next). The team's copy goes to CONTACT_TO_EMAIL in Turkish.
 */
type Lang = "en" | "tr";

const day = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric" });

const pct = (used: number, limit: number) => (limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100);

export type UsageEmailInput = {
  brand: string | null;
  lang: Lang;
  /** The share of the month used, the higher of AI work and assistant replies (0–100). */
  percent: number;
  botsUrl: string;
  contactUrl: string;
};

/** Which share of the month is nearest its limit (null when neither has a limit to measure). */
export function usageShare(u: { aiUsd: number; aiUsdLimit: number; chatReplies: number; chatRepliesLimit: number | null }): number {
  const ai = u.aiUsdLimit > 0 ? pct(u.aiUsd, u.aiUsdLimit) : 0;
  const chat = u.chatRepliesLimit && u.chatRepliesLimit > 0 ? pct(u.chatReplies, u.chatRepliesLimit) : 0;
  return Math.max(ai, chat);
}

export function usageEmail(i: UsageEmailInput): { subject: string; text: string } {
  const tr = i.lang === "tr";
  const brand = i.brand?.trim() || (tr ? "markanız" : "your brand");
  if (tr)
    return {
      subject: `${brand}: bu ayın bot kullanımı %${i.percent}`,
      text: [
        "Merhaba,",
        "",
        `${brand} botları bu ayın kullanım sınırının %${i.percent}'ini kullandı.`,
        "Sınır dolarsa ay sonuna kadar dosyalar saklanır ama işlenmez; web sitesindeki asistan da ziyaretçilerin adını ve telefonunu alıp size iletir, kendisi yanıt vermez. Yeni ayda her şey kendiliğinden yeniden çalışır.",
        "",
        `Daha büyük bir pakete geçmek isterseniz bize yazın:\n${i.contactUrl}`,
        `Botlarınız: ${i.botsUrl}`,
        "",
        "Sandy Labs",
      ].join("\n"),
    };
  return {
    subject: `${brand}: ${i.percent}% of this month's bot use`,
    text: [
      "Hello,",
      "",
      `${brand}'s bots have used ${i.percent}% of this month's limit.`,
      "If it runs out, files are kept but not worked on until the month ends, and the website assistant takes visitors' names and numbers for you instead of answering. Everything starts again by itself in the new month.",
      "",
      `To move to a larger package, write to us:\n${i.contactUrl}`,
      `Your bots: ${i.botsUrl}`,
      "",
      "Sandy Labs",
    ].join("\n"),
  };
}

export type RenewalEmailInput = { brand: string | null; lang: Lang; until: string; botsUrl: string; contactUrl: string };

export function renewalEmail(i: RenewalEmailInput): { subject: string; text: string } {
  const tr = i.lang === "tr";
  const brand = i.brand?.trim() || (tr ? "markanız" : "your brand");
  if (tr)
    return {
      subject: `${brand} botlarının süresi ${day(i.until, "tr")} tarihinde doluyor`,
      text: [
        "Merhaba,",
        "",
        `${brand} botlarının ödenmiş süresi ${day(i.until, "tr")} günü sonunda doluyor.`,
        "Ödemeniz o güne kadar bize ulaşırsa botlar ara vermeden çalışmaya devam eder. Ulaşmazsa botlar durur; kurulumlarınız ve dosyalarınız yerinde kalır, ödeme gelince kaldığı yerden devam eder.",
        "",
        `Sorunuz varsa bize yazın:\n${i.contactUrl}`,
        `Botlarınız: ${i.botsUrl}`,
        "",
        "Sandy Labs",
      ].join("\n"),
    };
  return {
    subject: `${brand}'s bots: paid time ends on ${day(i.until, "en")}`,
    text: [
      "Hello,",
      "",
      `The paid time for ${brand}'s bots ends at the end of ${day(i.until, "en")}.`,
      "If your payment reaches us by then, the bots keep working without a break. If not, they stop; your setups and files stay where they are and they carry on once the payment arrives.",
      "",
      `Questions? Write to us:\n${i.contactUrl}`,
      `Your bots: ${i.botsUrl}`,
      "",
      "Sandy Labs",
    ].join("\n"),
  };
}

/** The team's copy (Turkish): who, what, where to act. */
export function teamNoticeEmail(
  kind: "usage80" | "renewal",
  i: { brand: string | null; owner: string | null; percent?: number; until?: string; customersUrl: string },
): { subject: string; text: string } {
  const brand = i.brand?.trim() || "(adsız marka)";
  const who = i.owner ? ` (${i.owner})` : "";
  if (kind === "usage80")
    return {
      subject: `${brand}: aylık bot kullanımı %${i.percent ?? 80}`,
      text: [`${brand}${who} bu ayın bot kullanım sınırının %${i.percent ?? 80}'ine ulaştı.`, "Daha büyük paket teklif etmek için iyi bir an.", "", `Müşteriler: ${i.customersUrl}`].join("\n"),
    };
  return {
    subject: `${brand}: ödenmiş süre ${i.until ? day(i.until, "tr") : ""} tarihinde bitiyor`,
    text: [
      `${brand}${who} botlarının havaleyle ödenmiş süresi ${i.until ? day(i.until, "tr") : ""} günü sonunda bitiyor; müşteriye hatırlatma e-postası gitti.`,
      "Ödeme gelince Müşteriler sayfasından süreyi uzatın; gelmezse botlar o gün kendiliğinden durur.",
      "",
      `Müşteriler: ${i.customersUrl}`,
    ].join("\n"),
  };
}
