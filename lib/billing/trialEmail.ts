/**
 * The e-mail sent once, about a day before a brand's free trial ends (lib/data/trialReminders.ts).
 * Plain text, in the owner's language; it says only what is true: the date, what happens (the
 * bots pause, nothing is charged, no card was ever taken), and the next step: subscribing on
 * the Bots tab when payments are open, else writing to us.
 */
export type TrialEmailInput = {
  brand: string | null;
  endsAt: string;
  lang: "en" | "tr";
  botsUrl: string;
  contactUrl: string;
  canSubscribe: boolean;
};

export function trialEndingEmail(i: TrialEmailInput): { subject: string; text: string } {
  const tr = i.lang === "tr";
  const brand = i.brand?.trim() || (tr ? "markanız" : "your brand");
  const when = new Date(i.endsAt).toLocaleString(tr ? "tr-TR" : "en-GB", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (tr)
    return {
      subject: `${brand} için ücretsiz deneme yakında bitiyor`,
      text: [
        "Merhaba,",
        "",
        `${brand} botlarının ücretsiz denemesi ${when} (İstanbul saati) bitiyor.`,
        "Bittiğinde botlar duraklar; kart alınmadığı için hiçbir ücret çekilmez. Kurulumlarınız ve dosyalarınız yerinde kalır.",
        "",
        i.canSubscribe
          ? `Çalışmaya devam etsinler isterseniz Botlar sekmesinden abone olabilirsiniz:\n${i.botsUrl}`
          : `Abonelikler henüz açılmadı. Botların çalışmaya devam etmesini isterseniz bize yazın:\n${i.contactUrl}`,
        "",
        "Sandy Labs",
      ].join("\n"),
    };
  return {
    subject: `The free trial for ${brand} ends soon`,
    text: [
      "Hello,",
      "",
      `The free trial of ${brand}'s bots ends on ${when} (Istanbul time).`,
      "When it ends the bots pause; no card was taken, so nothing is charged. Your setups and files stay where they are.",
      "",
      i.canSubscribe
        ? `To keep them working, subscribe on the Bots tab:\n${i.botsUrl}`
        : `Subscriptions aren't open yet. If you'd like the bots to keep working, write to us:\n${i.contactUrl}`,
      "",
      "Sandy Labs",
    ].join("\n"),
  };
}
