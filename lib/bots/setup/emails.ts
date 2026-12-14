/**
 * The e-mail flows' setup. Its answers become the engine's settings (engine/bots/emails.py):
 * the flows to write (welcome, cart, after purchase, low stock, win-back, newsletter, campaign),
 * the sender (its domain is checked so the mails don't land in spam), the service they go out
 * from, the tone, and the discount or campaign when there is one.
 */
import { list, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const tones = {
  warm: "Sıcak ve samimi",
  expert: "Bilgili ve net",
  playful: "Neşeli ve enerjik",
  premium: "Sade ve seçkin",
} as const;

export const emailFlows = ["welcome", "cart", "post_purchase", "low_stock", "winback", "newsletter", "campaign"] as const;

export const emailsSetup: BotSetup = {
  bot: "emails",
  name: { en: "E-mail flows", tr: "E-posta akışları" },
  intro: {
    title: { en: "Let's write the e-mails that keep customers coming back.", tr: "Müşterileri geri getiren e-postaları yazalım." },
    body: {
      en: "It writes your welcome, cart, after-purchase, low-stock, win-back, newsletter and campaign e-mails, checks each one for spam signs, and checks your domain so they reach the inbox.",
      tr: "Hoş geldin, sepet, satın alma sonrası, stok, geri kazanma, bülten ve kampanya e-postalarınızı yazar; her birini spam işaretlerine karşı, alan adınızı da gelen kutusuna ulaşması için kontrol eder.",
    },
    minutes: 3,
  },
  review: { en: "Here's what your e-mails will be.", tr: "E-postalarınız böyle olacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "products",
      kind: "text",
      title: { en: "What do you sell, in a sentence?", tr: "Ne satıyorsunuz, bir cümleyle?" },
      placeholder: { en: "e.g. Handmade ceramic mugs and plates", tr: "ör. El yapımı seramik kupa ve tabaklar" },
    },
    {
      id: "flows",
      kind: "multi",
      title: { en: "Which e-mails should it write?", tr: "Hangi e-postaları yazsın?" },
      defaults: ["welcome", "cart", "post_purchase"],
      options: [
        { id: "welcome", label: { en: "Welcome", tr: "Hoş geldin" }, hint: { en: "3 e-mails after sign-up", tr: "Kayıttan sonra 3 e-posta" } },
        { id: "cart", label: { en: "Cart reminder", tr: "Sepet hatırlatma" }, hint: { en: "3 e-mails over 3 days", tr: "3 günde 3 e-posta" } },
        { id: "post_purchase", label: { en: "After purchase", tr: "Satın alma sonrası" }, hint: { en: "Thanks, tips, a review request", tr: "Teşekkür, ipucu, yorum isteği" } },
        { id: "low_stock", label: { en: "Running out", tr: "Ürün bitiyor" }, hint: { en: "Low stock, time to reorder", tr: "Stok azaldı, yenileme zamanı" } },
        { id: "winback", label: { en: "Win back", tr: "Geri kazanma" }, hint: { en: "For customers who went quiet", tr: "Uzun süredir gelmeyenlere" } },
        { id: "newsletter", label: { en: "Weekly newsletter", tr: "Haftalık bülten" } },
        { id: "campaign", label: { en: "Campaign", tr: "Kampanya" }, hint: { en: "Announcement and last call", tr: "Duyuru ve son çağrı" } },
      ],
    },
    {
      id: "campaign",
      kind: "text",
      title: { en: "What's the campaign?", tr: "Kampanya ne?" },
      placeholder: { en: "e.g. 20% off all mugs until Sunday", tr: "ör. Pazar'a kadar tüm kupalarda %20 indirim" },
      showIf: (a) => Array.isArray(a.flows) && (a.flows as string[]).includes("campaign"),
    },
    {
      id: "discount",
      kind: "text",
      title: { en: "A discount to offer in the welcome or cart e-mails?", tr: "Hoş geldin ya da sepet e-postasında bir indirim?" },
      placeholder: { en: "e.g. 10% with the code HELLO10", tr: "ör. HOSGELDIN10 koduyla %10" },
      optional: true,
      skip: { en: "No discount", tr: "İndirim yok" },
    },
    {
      id: "senderName",
      kind: "text",
      title: { en: "Whose name should they come from?", tr: "E-postalar kimin adıyla gelsin?" },
      placeholder: { en: "e.g. Ayşe from Lale", tr: "ör. Lale'den Ayşe" },
    },
    {
      id: "senderEmail",
      kind: "text",
      input: "email",
      check: "email",
      title: { en: "Which address do they go out from?", tr: "Hangi adresten gönderilecek?" },
      help: { en: "Its domain is checked (SPF, DKIM, DMARC) so mail reaches the inbox.", tr: "Alan adı kontrol edilir (SPF, DKIM, DMARC), e-postalar gelen kutusuna düşsün." },
      placeholder: { en: "hello@yourbusiness.com", tr: "merhaba@isletmeniz.com" },
    },
    {
      id: "service",
      kind: "choice",
      title: { en: "What do you send them with?", tr: "Hangi servisle gönderiyorsunuz?" },
      options: [
        { id: "google", label: { en: "Google Workspace (Gmail)", tr: "Google Workspace (Gmail)" } },
        { id: "microsoft", label: { en: "Microsoft 365 (Outlook)", tr: "Microsoft 365 (Outlook)" } },
        { id: "mailchimp", label: { en: "Mailchimp", tr: "Mailchimp" } },
        { id: "klaviyo", label: { en: "Klaviyo", tr: "Klaviyo" } },
        { id: "brevo", label: { en: "Brevo", tr: "Brevo" } },
        { id: "sendgrid", label: { en: "SendGrid", tr: "SendGrid" } },
        { id: "other", label: { en: "Another one / not sure", tr: "Başka / emin değilim" } },
      ],
    },
    {
      id: "tone",
      kind: "choice",
      title: { en: "How should they sound?", tr: "Nasıl bir dille yazılsın?" },
      options: [
        { id: "warm", label: { en: "Warm and friendly", tr: "Sıcak ve samimi" } },
        { id: "expert", label: { en: "Knowledgeable and exact", tr: "Bilgili ve net" } },
        { id: "playful", label: { en: "Cheerful", tr: "Neşeli ve enerjik" } },
        { id: "premium", label: { en: "Quiet and refined", tr: "Sade ve seçkin" } },
      ],
    },
  ],
  toSettings(a) {
    const tone = (str(a, "tone") || "warm") as keyof typeof tones;
    const flows = list(a, "flows").filter((f) => (emailFlows as readonly string[]).includes(f));
    return {
      marka: str(a, "name"),
      urunler: str(a, "products"),
      ton: tones[tone] ?? tones.warm,
      akislar: flows.length ? flows : ["welcome", "cart", "post_purchase"],
      kampanya: flows.includes("campaign") ? str(a, "campaign") : "",
      indirim: str(a, "discount"),
      gonderen_ad: str(a, "senderName"),
      gonderen_eposta: str(a, "senderEmail"),
      servis: str(a, "service") || "other",
      adres: str(a, "address"),
    };
  },
};
