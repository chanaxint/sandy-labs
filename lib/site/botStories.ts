/**
 * The bots page's story (components/bots-page/BotStory.tsx): an opening sentence that comes
 * word by word with the scroll, then each ready-made bot as a scene, an emotional headline
 * over what it really does (the facts come from lib/ecosystem/bots.ts), and a closing
 * question. No numbers are promised; every line says only what the bot does.
 */
import type { Localized } from "@/lib/i18n/types";

export const storyCopy = {
  opening: {
    en: "While you're at home, the office work keeps moving.",
    tr: "Siz evdeyken, ofisteki işler yürümeye devam etsin.",
  },
  openingNote: {
    en: "Twelve ready-made bots. Each is set up with your own files and rules, and tried on your real documents before you start.",
    tr: "On iki hazır bot. Her biri sizin dosyalarınız ve kurallarınızla kurulur, başlamadan önce gerçek belgelerinizle denenir.",
  },
  give: { en: "You give", tr: "Siz verirsiniz" },
  get: { en: "You get", tr: "Siz alırsınız" },
  closing: { en: "Choose the team that works while you sleep.", tr: "Siz uyurken çalışacak ekibinizi seçin." },
} satisfies Record<string, Localized>;

/** Each bot's headline and the few lines under it, by the bot's id in lib/ecosystem/bots.ts. */
export const botStories: Record<string, { headline: Localized; body: Localized }> = {
  invoices: {
    headline: { en: "Your evenings aren't for typing invoices.", tr: "Akşamlarınız fatura girmekle geçmesin." },
    body: {
      en: "Snap a photo or drop the PDF; a sheet ready for your accounting software comes back. It flags the doubtful lines, and the last word is yours.",
      tr: "Fotoğrafını çekin ya da PDF'ini bırakın; muhasebe programınıza hazır bir tablo gelsin. Şüpheli satırları o işaretler, son söz sizin.",
    },
  },
  collections: {
    headline: { en: "Chasing payments shouldn't weigh on you.", tr: "Alacak hatırlatmak artık sizi germesin." },
    body: {
      en: "It works out who owes what and for how long, and writes a polite reminder for each. You look before anything goes out.",
      tr: "Kimin ne kadar ve ne zamandır borçlu olduğunu çıkarır, her biri için kibar bir hatırlatma yazar. Gitmeden önce siz bakarsınız.",
    },
  },
  quotes: {
    headline: { en: "When a customer asks, the quote is already there.", tr: "Müşteri sorduğunda teklif zaten hazır olsun." },
    body: {
      en: "Hand over the request just as they wrote it; a priced, numbered quote on your letterhead comes back as a Word file.",
      tr: "Talebi yazıldığı gibi verin; antetli kâğıdınızda, fiyatlı ve numaralı bir Word teklifi gelsin.",
    },
  },
  reports: {
    headline: { en: "Monday morning, the state of your business arrives with your coffee.", tr: "Pazartesi sabahı işinizin hali kahvenizle gelsin." },
    body: {
      en: "From your sales and expense files: a report with charts and a short commentary, in your inbox every Monday.",
      tr: "Satış ve gider dosyalarınızdan grafikli, kısa yorumlu bir rapor; her pazartesi e-postanızda.",
    },
  },
  assistant: {
    headline: { en: "Even while you sleep, no customer goes unanswered.", tr: "Siz uyurken de müşteriniz cevapsız kalmasın." },
    body: {
      en: "On your website and WhatsApp it answers from your prices, hours and frequently asked questions, and hands complaints to your team.",
      tr: "Web sitenizde ve WhatsApp'ta fiyatlarınızdan, çalışma saatlerinizden ve sık sorulanlardan cevap verir; şikâyetleri ekibinize devreder.",
    },
  },
  knowledge: {
    headline: { en: "Your team stops asking you the same question.", tr: "Ekibiniz aynı soruyu size sormayı bıraksın." },
    body: {
      en: "Your procedures, price lists and regulations in one place; every answer comes with the document it's from.",
      tr: "Prosedürleriniz, fiyat listeleriniz ve yönetmelikleriniz tek yerde; her cevap geldiği belgeyle birlikte.",
    },
  },
  products: {
    headline: { en: "Let your products speak for themselves.", tr: "Ürünleriniz kendini anlatsın." },
    body: {
      en: "The product's details and a few notes are enough; it writes titles and descriptions for your store and for each marketplace.",
      tr: "Ürün bilgisi ve birkaç notunuz yeter; mağazanız ve her pazaryeri için ayrı başlık ve açıklama yazar.",
    },
  },
  grants: {
    headline: { en: "Don't lose a grant somewhere in the pages.", tr: "Destek fırsatları sayfalar arasında kaybolmasın." },
    body: {
      en: "Give it the programme's guide and your company's details; a checklist of the conditions with page numbers and a draft application come back.",
      tr: "Programın rehberini ve firma bilgilerinizi verin; sayfa numaralı şart listesi ve taslak başvuru gelsin.",
    },
  },
  website: {
    headline: { en: "Your business, open on the internet too.", tr: "İşletmeniz internette de açık olsun." },
    body: {
      en: "Tell it what you do and how to reach you; a one-page website comes back, written and built in your colours, ready to put online.",
      tr: "Ne yaptığınızı ve size nasıl ulaşılacağını anlatın; renklerinizle yazılmış ve kurulmuş, yayına hazır tek sayfalık bir site gelsin.",
    },
  },
  emails: {
    headline: { en: "The right e-mail, at the right moment, in the inbox.", tr: "Doğru e-posta, doğru anda, gelen kutusunda." },
    body: {
      en: "Welcome, the forgotten cart, after the purchase, running low, a long silence, the newsletter, the campaign: each one written, checked for spam signs, and your domain checked too.",
      tr: "Hoş geldin, unutulan sepet, satın alma sonrası, biten ürün, uzun sessizlik, bülten, kampanya: her biri yazılır, spam işaretlerine karşı kontrol edilir; alan adınız da.",
    },
  },
  content: {
    headline: { en: "A month of content, planned in one sitting.", tr: "Bir aylık içerik, tek oturuşta planlı." },
    body: {
      en: "Day by day: the idea, the first three seconds, the edit, the words to say and what to film, with every shot of the month on one list.",
      tr: "Gün gün: fikir, ilk üç saniye, kurgu, söylenecek metin ve çekilecekler; ayın bütün çekimleri tek listede.",
    },
  },
  orders: {
    headline: { en: "No more money sitting on the shelf, no more empty shelves.", tr: "Ne rafta bekleyen para kalsın, ne boş raf." },
    body: {
      en: "From your past sales and your stock it works out how much of each product to order this month, season included, and shows the arithmetic. In beta: you check it before you order.",
      tr: "Geçmiş satışlarınızdan ve stoğunuzdan, mevsimi de hesaba katarak her üründen bu ay ne kadar sipariş vermeniz gerektiğini çıkarır ve hesabını gösterir. Beta: sipariş vermeden önce siz kontrol edersiniz.",
    },
  },
  creatives: {
    headline: { en: "Test your ads, don't guess them.", tr: "Reklamlarınızı tahmin etmeyin, test edin." },
    body: {
      en: "Your audiences across, your angles down: each square a written ad with its hook, text and visual, checked against the platforms' limits.",
      tr: "Kitleleriniz yan yana, açılarınız alt alta: her kare kancası, metni ve görseliyle yazılmış bir reklam; platform sınırlarına göre kontrol edilmiş.",
    },
  },
};

/** The few words drawn inside the scenes. */
export const sceneWords = {
  flagged: { en: "check", tr: "kontrol" },
  reminder: { en: "Hello, a gentle reminder about…", tr: "Merhaba, küçük bir hatırlatma…" },
  request: { en: "3 doors, fitting included, how much?", tr: "3 kapı, montaj dahil ne kadar?" },
  quote: { en: "QUOTE", tr: "TEKLİF" },
  monday: { en: "Monday 08:00", tr: "Pazartesi 08:00" },
  askHours: { en: "Are you open on Sunday?", tr: "Pazar açık mısınız?" },
  answerHours: { en: "We're open 10:00 to 18:00 on Sundays.", tr: "Pazar günleri 10:00–18:00 arası açığız." },
  teamAsk: { en: "What's our return window?", tr: "İade süremiz kaç gün?" },
  teamAnswer: { en: "As written in the returns procedure.", tr: "İade prosedüründe yazdığı gibi." },
  source: { en: "Returns.pdf, p. 4", tr: "İade.pdf, s. 4" },
  store: { en: "Your store", tr: "Mağazanız" },
  market: { en: "Marketplace", tr: "Pazaryeri" },
  guide: { en: "Programme guide", tr: "Program rehberi" },
  page: { en: "p.", tr: "s." },
  yourSite: { en: "yourbusiness.com", tr: "isletmeniz.com" },
  inbox: { en: "Inbox", tr: "Gelen kutusu" },
  spamFree: { en: "not spam", tr: "spam değil" },
  mails: { en: "Welcome|Your cart|Thank you|Running low", tr: "Hoş geldiniz|Sepetiniz|Teşekkürler|Bitmek üzere" },
  week: { en: "M|T|W|T|F|S|S", tr: "P|S|Ç|P|C|C|P" },
  shoot: { en: "Shoot day", tr: "Çekim günü" },
  angles: { en: "Pain|Benefit|Proof", tr: "Dert|Fayda|Kanıt" },
  order: { en: "Order", tr: "Sipariş" },
  orderLines: { en: "Flour|Sugar|Oil|Cones", tr: "Un|Şeker|Yağ|Külah" },
} satisfies Record<string, Localized>;
