/**
 * Words for the business bots in an account: saving a setup to a brand (the end of
 * /bots/setup) and the workspace's Bots page. docs/business-bots-platform.md, "How a
 * customer gets a bot".
 */
import type { BusinessBotId } from "@/lib/bots/ids";
import type { BotInstallStatus } from "@/lib/db/types";

export const saveBotsCopy = {
  title: { en: "Keep it in your account", tr: "Hesabınızda saklayın" },
  notConnected: {
    en: "Accounts aren't connected yet, so this stays on this device for now. Send it to us and we'll set the bots up with you.",
    tr: "Hesaplar henüz bağlı değil, bu yüzden şimdilik bu cihazda kalıyor. Bize gönderin, botları sizinle birlikte kuralım.",
  },
  signedOut: {
    en: "Create an account (or sign in) and this setup goes to your brand's workspace, where the bots will run.",
    tr: "Hesap oluşturun (ya da giriş yapın), bu kurulum markanızın çalışma alanına gitsin; botlar orada çalışacak.",
  },
  signUp: { en: "Create an account", tr: "Hesap oluştur" },
  signIn: { en: "Sign in", tr: "Giriş yap" },
  pick: { en: "Which brand are these bots for?", tr: "Bu botlar hangi marka için?" },
  newBrand: { en: "A new brand: {name}", tr: "Yeni marka: {name}" },
  newUnnamed: { en: "A new brand", tr: "Yeni bir marka" },
  unnamed: { en: "Unnamed brand", tr: "İsimsiz marka" },
  save: { en: "Save to this brand", tr: "Bu markaya kaydet" },
  saving: { en: "Saving…", tr: "Kaydediliyor…" },
  saved: { en: "Saved to {name}.", tr: "{name} markasına kaydedildi." },
  open: { en: "Open its bots", tr: "Botlarını aç" },
  missing: {
    en: "{bot}: a few answers are still missing; finish them from the workspace.",
    tr: "{bot}: birkaç cevap eksik; çalışma alanından tamamlayın.",
  },
  failed: { en: "It couldn't be saved. Please try again.", tr: "Kaydedilemedi. Lütfen tekrar deneyin." },
  rateLimited: { en: "Too many tries. Please wait a while.", tr: "Çok fazla deneme oldu. Lütfen biraz bekleyin." },
} as const;

export const workspaceBotsCopy = {
  eyebrow: { en: "Business bots", tr: "İş botları" },
  title: { en: "Your bots", tr: "Botlarınız" },
  lede: {
    en: "Each bot goes through four steps: you set it up, connect it to your tools, try it on your own documents, then it goes live.",
    tr: "Her bot dört adımdan geçer: siz kurarsınız, araçlarınıza bağlarsınız, kendi belgelerinizle denersiniz, sonra çalışmaya başlar.",
  },
  engineOff: {
    en: "The bot engine isn't connected yet. Your setups are saved here and go to the engine as soon as it is; no bot is working until then.",
    tr: "Bot motoru henüz bağlı değil. Kurulumlarınız burada kayıtlı ve motor bağlanınca ona gider; o zamana kadar hiçbir bot çalışmıyor.",
  },
  steps: {
    setup: { en: "Set up", tr: "Kurulum" },
    connect: { en: "Connect", tr: "Bağlantı" },
    try: { en: "Try", tr: "Deneme" },
    live: { en: "Live", tr: "Çalışıyor" },
  },
  status: {
    setup: { en: "Answers missing", tr: "Cevaplar eksik" },
    ready: { en: "Set up, waiting for the bot engine", tr: "Kuruldu, bot motorunu bekliyor" },
    testing: { en: "Being tried", tr: "Deneniyor" },
    live: { en: "Working", tr: "Çalışıyor" },
    paused: { en: "Paused", tr: "Durduruldu" },
  } satisfies Record<BotInstallStatus, { en: string; tr: string }>,
  pending: { en: "Your latest changes wait for the engine.", tr: "Son değişiklikleriniz motoru bekliyor." },
  edit: { en: "Edit setup", tr: "Kurulumu düzenle" },
  run: {
    start: { en: "Put it to work", tr: "Çalıştır" },
    pause: { en: "Pause", tr: "Duraklat" },
    resume: { en: "Resume", tr: "Devam ettir" },
    busy: { en: "Asking the bot engine…", tr: "Bot motoruna soruluyor…" },
    tryFirst: {
      en: "Try it on your own documents first; when you're happy, put it to work.",
      tr: "Önce kendi belgelerinizle deneyin; içinize sinince çalıştırın.",
    },
    pausedNote: {
      en: "Paused: it takes no new work. If your plan ended, it was paused for you; resume it once the plan holds it again.",
      tr: "Duraklatıldı: yeni iş almıyor. Planınız bittiyse sizin için duraklatıldı; plan onu yeniden kapsayınca devam ettirin.",
    },
  },
  /** Each bot's connect page (/workspace/{id}/bots/{bot}). */
  connect: {
    assistant: { en: "Website code", tr: "Web sitesi kodu" },
    invoices: { en: "Open invoices", tr: "Faturaları aç" },
    collections: { en: "Upload your balances", tr: "Cari listeyi yükle" },
    reports: { en: "Upload sales files", tr: "Satış dosyalarını yükle" },
    products: { en: "Upload product list", tr: "Ürün listesini yükle" },
    knowledge: { en: "Upload documents", tr: "Belgeleri yükle" },
    quotes: { en: "Upload price list", tr: "Fiyat listesini yükle" },
    grants: { en: "Upload documents", tr: "Belgeleri yükle" },
    website: { en: "Make my page", tr: "Sayfamı yap" },
    emails: { en: "Write my e-mails", tr: "E-postalarımı yaz" },
    content: { en: "Plan my month", tr: "Ayımı planla" },
    creatives: { en: "Build the matrix", tr: "Matrisi kur" },
    orders: { en: "Open the order desk", tr: "Sipariş masasını aç" },
  } satisfies Record<BusinessBotId, { en: string; tr: string }>,
  finish: { en: "Finish setup", tr: "Kurulumu tamamla" },
  inbox: { en: "Requests", tr: "Talepler" },
  add: { en: "Set up", tr: "Kur" },
  others: { en: "More bots", tr: "Diğer botlar" },
  none: { en: "No bot is set up for this brand yet.", tr: "Bu marka için henüz kurulmuş bot yok." },
  browse: { en: "See the bots", tr: "Botları incele" },
  saved: { en: "Saved", tr: "Kaydedildi" },
  device: {
    title: { en: "Setups on this device", tr: "Bu cihazdaki kurulumlar" },
    lede: {
      en: "You set these bots up before signing in. Add them to this brand?",
      tr: "Bu botları giriş yapmadan önce kurmuştunuz. Bu markaya ekleyelim mi?",
    },
    add: { en: "Add to this brand", tr: "Bu markaya ekle" },
    failed: { en: "They couldn't be added. Please try again.", tr: "Eklenemedi. Lütfen tekrar deneyin." },
  },
} as const;
