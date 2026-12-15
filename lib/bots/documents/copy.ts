/**
 * Words for the file desks (components/bots/FileDesk.tsx, the invoices desk shares the
 * common ones): what each bot asks for, in the customer's words, and the desk's own words.
 */
import type { BusinessBotId } from "@/lib/bots/ids";
import type { BotDocumentStatus } from "@/lib/db/types";
import type { Localized } from "@/lib/i18n/types";

/** Shared by every desk (the invoices desk included). */
export const deskCopy = {
  dropActive: { en: "Let go to upload", tr: "Bırakın, yüklensin" },
  or: { en: "or", tr: "ya da" },
  choose: { en: "Choose files", tr: "Dosya seçin" },
  photo: { en: "Take a photo", tr: "Fotoğraf çekin" },
  uploading: { en: "Uploading {n} of {total}…", tr: "{total} dosyadan {n}. yükleniyor…" },
  added: { en: "{n} added", tr: "{n} eklendi" },
  duplicates: { en: "{n} already here (not added twice)", tr: "{n} zaten vardı (iki kez eklenmedi)" },
  refused: { en: "{n} couldn't be added", tr: "{n} eklenemedi" },
  refusedWhy: {
    too_large: { en: "larger than 8 MB", tr: "8 MB'tan büyük" },
    rate_limited: { en: "too many at once, try again in a while", tr: "aynı anda çok fazla, biraz sonra tekrar deneyin" },
    other: { en: "something went wrong", tr: "bir şeyler ters gitti" },
  },
  engineOff: {
    en: "The bot engine isn't connected yet: your files are kept here safely and go to the bot as soon as it is. Nothing is read until then.",
    tr: "Bot motoru henüz bağlı değil: dosyalarınız burada güvenle saklanıyor ve motor bağlanınca bota gidecek. O zamana kadar hiçbiri okunmuyor.",
  },
  notLive: {
    en: "This bot isn't running yet (its setup waits for the bot engine). Files you add now go to it once it runs.",
    tr: "Bu bot henüz çalışmıyor (kurulumu bot motorunu bekliyor). Şimdi eklediğiniz dosyalar bot çalışınca ona gidecek.",
  },
  remove: { en: "Remove", tr: "Kaldır" },
  removeLabel: { en: "Remove {name}", tr: "{name} dosyasını kaldır" },
  later: { en: "Coming later, one click", tr: "Yakında, tek tıkla" },
  back: { en: "All bots", tr: "Tüm botlar" },
  setUp: { en: "Set up {name}", tr: "{name} kurulumunu yap" },
  rows: { en: "{n} rows", tr: "{n} satır" },
  pages: { en: "{n} pages", tr: "{n} sayfa" },
} as const;

/** Asking the knowledge assistant (components/bots/KnowledgeAsk.tsx). */
export const askCopy = {
  title: { en: "Ask your documents", tr: "Belgelerinize sorun" },
  label: { en: "Your question", tr: "Sorunuz" },
  placeholder: { en: "e.g. How many days of annual leave do we have?", tr: "ör. Yıllık izin kaç gün?" },
  ask: { en: "Ask", tr: "Sor" },
  asking: { en: "Looking…", tr: "Bakılıyor…" },
  part: { en: "part", tr: "bölüm" },
} as const;

/** What a bot made from a file (components/bots/BotOutput.tsx). */
export const outputCopy = {
  open: { en: "Open the result", tr: "Sonucu aç" },
  close: { en: "Close the result", tr: "Sonucu kapat" },
  csv: { en: "Download for Excel (CSV)", tr: "Excel için indir (CSV)" },
  more: { en: "Show all {n} rows", tr: "{n} satırın hepsini göster" },
  drafts: { en: "Ready to send", tr: "Göndermeye hazır" },
  copy: { en: "Copy", tr: "Kopyala" },
  copied: { en: "Copied", tr: "Kopyalandı" },
  download: { en: "Download {file}", tr: "{file} indir" },
  preview: { en: "Preview", tr: "Önizle" },
  hidePreview: { en: "Hide preview", tr: "Önizlemeyi kapat" },
  whatsapp: { en: "WhatsApp", tr: "WhatsApp" },
  email: { en: "E-mail", tr: "E-posta" },
  sendNote: {
    en: "Nothing is sent by itself: WhatsApp and e-mail open with the message written in, and you press send.",
    tr: "Hiçbir şey kendiliğinden gönderilmez: WhatsApp ve e-posta mesaj yazılı açılır, gönder tuşuna siz basarsınız.",
  },
  check: {
    en: "Written by the bot from your file: read it before you send or publish it.",
    tr: "Bot dosyanızdan yazdı: göndermeden ya da yayımlamadan önce okuyun.",
  },
} as const;

export const fileStatusCopy: Record<BotDocumentStatus, Localized> = {
  waiting: { en: "Waiting for the bot engine", tr: "Bot motorunu bekliyor" },
  queued: { en: "In line", tr: "Sırada" },
  reading: { en: "Being taken in…", tr: "İşleniyor…" },
  read: { en: "Taken in", tr: "İşlendi" },
  failed: { en: "Couldn't be used", tr: "Kullanılamadı" },
};

export type FileDeskCopy = {
  title: Localized;
  lede: Localized;
  /** what to upload, one line each */
  what: Localized[];
  drop: Localized;
  kinds: Localized;
  /** why a file of another kind was refused */
  wrongType: Localized;
  list: Localized;
  empty: Localized;
  notSetUp: Localized;
};

const sheetKinds: Localized = { en: "Excel (XLSX, XLS) or CSV · 8 MB a file at most", tr: "Excel (XLSX, XLS) ya da CSV · dosya başına en fazla 8 MB" };
const notSheet: Localized = { en: "not an Excel or CSV file", tr: "Excel ya da CSV dosyası değil" };

export const fileDeskCopy: Record<Exclude<BusinessBotId, "assistant" | "invoices" | "orders">, FileDeskCopy> = {
  collections: {
    title: { en: "Your balances list", tr: "Cari bakiye listeniz" },
    lede: {
      en: "Upload the list of who owes you what, exported from your accounting software. The bot finds what is overdue and writes each reminder; it never sends one without you.",
      tr: "Kimin size ne kadar borçlu olduğunu gösteren listeyi muhasebe programınızdan alıp yükleyin. Bot vadesi geçenleri bulur ve her hatırlatmayı yazar; sizsiz hiçbirini göndermez.",
    },
    what: [
      { en: "Customer name, amount owed and due date (one row per invoice or per customer)", tr: "Müşteri adı, borç tutarı ve vade tarihi (fatura ya da müşteri başına bir satır)" },
      { en: "An e-mail or phone column if you have one", tr: "Varsa e-posta ya da telefon sütunu" },
      { en: "Upload a new list whenever it changes; the latest one is used", tr: "Liste değiştikçe yenisini yükleyin; en son yüklenen kullanılır" },
    ],
    drop: { en: "Drop your balances list here", tr: "Cari listenizi buraya bırakın" },
    kinds: sheetKinds,
    wrongType: notSheet,
    list: { en: "Uploaded lists", tr: "Yüklenen listeler" },
    empty: { en: "No list yet.", tr: "Henüz liste yok." },
    notSetUp: { en: "Set up the collections tracker first: it needs your terms and how your reminders should sound.", tr: "Önce tahsilat takibini kurun: vadelerinizi ve hatırlatmalarınızın nasıl olacağını bilmesi gerekiyor." },
  },
  reports: {
    title: { en: "Your sales and expenses", tr: "Satış ve giderleriniz" },
    lede: {
      en: "Upload your sales and expense files. The weekly report is written from them; the first time, we match their columns with you once.",
      tr: "Satış ve gider dosyalarınızı yükleyin. Haftalık rapor bunlardan yazılır; ilk seferde sütunlarını sizinle bir kez eşleştiririz.",
    },
    what: [
      { en: "Sales: date, amount, and product or customer if you have them", tr: "Satışlar: tarih, tutar; varsa ürün ya da müşteri" },
      { en: "Expenses: date, amount, kind of expense", tr: "Giderler: tarih, tutar, gider türü" },
      { en: "Upload the new week's files each week, or one file that grows", tr: "Her hafta yeni dosyaları ya da büyüyen tek bir dosyayı yükleyin" },
    ],
    drop: { en: "Drop your sales and expense files here", tr: "Satış ve gider dosyalarınızı buraya bırakın" },
    kinds: sheetKinds,
    wrongType: notSheet,
    list: { en: "Uploaded files", tr: "Yüklenen dosyalar" },
    empty: { en: "No file yet.", tr: "Henüz dosya yok." },
    notSetUp: { en: "Set up the weekly report first: it needs to know what to watch and when to send it.", tr: "Önce haftalık raporu kurun: neyi izleyeceğini ve ne zaman göndereceğini bilmesi gerekiyor." },
  },
  products: {
    title: { en: "Your product list", tr: "Ürün listeniz" },
    lede: {
      en: "Upload your products as a sheet. The bot writes each one's title and description in your brand's words, by each store's rules; you approve them before they go anywhere.",
      tr: "Ürünlerinizi bir tablo olarak yükleyin. Bot her birinin başlığını ve açıklamasını markanızın diliyle, her mağazanın kurallarına göre yazar; bir yere gitmeden önce siz onaylarsınız.",
    },
    what: [
      { en: "One row per product: name, and code (SKU) if you have one", tr: "Ürün başına bir satır: ad ve varsa ürün kodu (SKU)" },
      { en: "Whatever you know about it: material, size, colour, your own notes", tr: "Bildiğiniz her şey: malzeme, ölçü, renk, kendi notlarınız" },
      { en: "A marketplace's own product export works too", tr: "Bir pazaryerinden aldığınız ürün listesi de olur" },
    ],
    drop: { en: "Drop your product list here", tr: "Ürün listenizi buraya bırakın" },
    kinds: sheetKinds,
    wrongType: notSheet,
    list: { en: "Uploaded lists", tr: "Yüklenen listeler" },
    empty: { en: "No list yet.", tr: "Henüz liste yok." },
    notSetUp: { en: "Set up product copy first: it needs your brand's voice and where you sell.", tr: "Önce ürün metinlerini kurun: markanızın dilini ve nerede sattığınızı bilmesi gerekiyor." },
  },
  knowledge: {
    title: { en: "Your documents", tr: "Belgeleriniz" },
    lede: {
      en: "Upload the documents your team should be able to ask about. Every answer shows the page it came from; what isn't in them, it says it doesn't know.",
      tr: "Ekibinizin soru sorabileceği belgeleri yükleyin. Her cevap geldiği sayfayı gösterir; belgelerde olmayanı bilmediğini söyler.",
    },
    what: [
      { en: "Procedures, instructions, the staff handbook", tr: "Prosedürler, talimatlar, personel el kitabı" },
      { en: "Price lists, product and technical sheets, regulations", tr: "Fiyat listeleri, ürün ve teknik dokümanlar, mevzuat" },
      { en: "Remove an old version when you upload its new one", tr: "Yenisini yüklediğinizde eski sürümü kaldırın" },
    ],
    drop: { en: "Drop documents here", tr: "Belgeleri buraya bırakın" },
    kinds: { en: "PDF, Word, Excel, CSV or text · 8 MB a file at most", tr: "PDF, Word, Excel, CSV ya da metin · dosya başına en fazla 8 MB" },
    wrongType: { en: "not a PDF, Word, Excel or text file", tr: "PDF, Word, Excel ya da metin dosyası değil" },
    list: { en: "Uploaded documents", tr: "Yüklenen belgeler" },
    empty: { en: "No document yet.", tr: "Henüz belge yok." },
    notSetUp: { en: "Set up the knowledge assistant first: it needs to know which documents matter and what your team asks.", tr: "Önce bilgi asistanını kurun: hangi belgelerin önemli olduğunu ve ekibinizin ne sorduğunu bilmesi gerekiyor." },
  },
  quotes: {
    title: { en: "Your price list and logo", tr: "Fiyat listeniz ve logonuz" },
    lede: {
      en: "Upload your price list, your logo and, if you like, a quote you sent before. Quotes are built from your own prices only, under your logo.",
      tr: "Fiyat listenizi, logonuzu ve isterseniz daha önce gönderdiğiniz bir teklifi yükleyin. Teklifler yalnızca sizin fiyatlarınızla, logonuzun altında hazırlanır.",
    },
    what: [
      { en: "The price list: item, unit, price (Excel or CSV)", tr: "Fiyat listesi: kalem, birim, fiyat (Excel ya da CSV)" },
      { en: "Your logo (PNG or JPG)", tr: "Logonuz (PNG ya da JPG)" },
      { en: "An earlier quote, so new ones follow its look (PDF)", tr: "Yenileri ona benzesin diye önceki bir teklif (PDF)" },
    ],
    drop: { en: "Drop your price list and logo here", tr: "Fiyat listenizi ve logonuzu buraya bırakın" },
    kinds: { en: "Excel, CSV, PDF, PNG or JPG · 8 MB a file at most", tr: "Excel, CSV, PDF, PNG ya da JPG · dosya başına en fazla 8 MB" },
    wrongType: { en: "not an Excel, CSV, PDF, PNG or JPG file", tr: "Excel, CSV, PDF, PNG ya da JPG dosyası değil" },
    list: { en: "Uploaded files", tr: "Yüklenen dosyalar" },
    empty: { en: "No file yet.", tr: "Henüz dosya yok." },
    notSetUp: { en: "Set up the quote builder first: it needs your company details and how you write a quote.", tr: "Önce teklif hazırlayıcıyı kurun: firma bilgilerinizi ve teklifi nasıl yazdığınızı bilmesi gerekiyor." },
  },
  grants: {
    title: { en: "Your company's documents", tr: "Şirket belgeleriniz" },
    lede: {
      en: "Upload the programme's guide and your company's documents. The bot lists the conditions with their page numbers, checks them against your company and drafts the application; you send it.",
      tr: "Destek programının rehberini ve şirketinizin belgelerini yükleyin. Bot şartları sayfa numaralarıyla listeler, şirketinizle karşılaştırır ve başvuru taslağını yazar; gönderen sizsiniz.",
    },
    what: [
      { en: "The programme's guide or call (PDF)", tr: "Programın rehberi ya da çağrı metni (PDF)" },
      { en: "Activity certificate, trade registry gazette, signature circular", tr: "Faaliyet belgesi, ticaret sicil gazetesi, imza sirküleri" },
      { en: "Last year's balance sheet and income statement, staff count", tr: "Son yılın bilançosu ve gelir tablosu, çalışan sayısı" },
    ],
    drop: { en: "Drop documents here", tr: "Belgeleri buraya bırakın" },
    kinds: { en: "PDF, Word, Excel or a photo · 8 MB a file at most", tr: "PDF, Word, Excel ya da fotoğraf · dosya başına en fazla 8 MB" },
    wrongType: { en: "not a PDF, Word, Excel file or a photo", tr: "PDF, Word, Excel dosyası ya da fotoğraf değil" },
    list: { en: "Uploaded documents", tr: "Yüklenen belgeler" },
    empty: { en: "No document yet.", tr: "Henüz belge yok." },
    notSetUp: { en: "Set up grant applications first: it needs your company's basics.", tr: "Önce destek başvurusunu kurun: şirketinizin temel bilgilerini bilmesi gerekiyor." },
  },  website: {
    title: { en: "Your website", tr: "Web siteniz" },
    lede: {
      en: "Write what's new in a few lines (or upload a document about your business) and the bot writes and builds your one-page website from it and your setup. You download it and put it online; it publishes nothing itself.",
      tr: "Yeni olanı birkaç satırla yazın (ya da işletmenizi anlatan bir belge yükleyin); bot bundan ve kurulumunuzdan tek sayfalık sitenizi yazıp kurar. Siz indirip yayına alırsınız; kendisi hiçbir şey yayınlamaz.",
    },
    what: [
      { en: "What you do, for whom, what makes you different", tr: "Ne yaptığınız, kimin için, sizi farklı kılan" },
      { en: "Opening hours, delivery, prices if you want them shown", tr: "Çalışma saatleri, teslimat, gösterilsin istediğiniz fiyatlar" },
      { en: "Or a brochure or company profile (PDF, Word)", tr: "Ya da bir broşür veya şirket tanıtımı (PDF, Word)" },
    ],
    drop: { en: "Drop a document here", tr: "Belgeyi buraya bırakın" },
    kinds: { en: "Text, PDF or Word · 8 MB a file at most", tr: "Metin, PDF ya da Word · dosya başına en fazla 8 MB" },
    wrongType: { en: "not a text, PDF or Word file", tr: "metin, PDF ya da Word dosyası değil" },
    list: { en: "Your pages", tr: "Sayfalarınız" },
    empty: { en: "No page yet: write a few lines above.", tr: "Henüz sayfa yok: yukarıya birkaç satır yazın." },
    notSetUp: { en: "Set up the website maker first: it needs your business, contact details and colours.", tr: "Önce web sitesi botunu kurun: işletmenizi, iletişim bilgilerinizi ve renklerinizi bilmesi gerekiyor." },
  },
  emails: {
    title: { en: "Your e-mail flows", tr: "E-posta akışlarınız" },
    lede: {
      en: "Write what to know this time (a new product, a campaign, the season) and the bot writes the flows you chose, checks each e-mail for spam signs and your domain's records. You paste them into your e-mail service; nothing is sent from here.",
      tr: "Bu sefer bilinmesi gerekeni yazın (yeni ürün, kampanya, sezon); bot seçtiğiniz akışları yazar, her e-postayı spam işaretlerine, alan adınızın kayıtlarını da kontrol eder. Siz e-posta servisinize yapıştırırsınız; buradan hiçbir şey gönderilmez.",
    },
    what: [
      { en: "What's new: products, a campaign, its dates", tr: "Yenilikler: ürünler, kampanya, tarihleri" },
      { en: "What your customers ask most", tr: "Müşterilerinizin en çok sorduğu" },
      { en: "Or a product list (Excel) for the newsletter", tr: "Ya da bülten için bir ürün listesi (Excel)" },
    ],
    drop: { en: "Drop a document here", tr: "Belgeyi buraya bırakın" },
    kinds: { en: "Text, PDF, Word, Excel or CSV · 8 MB a file at most", tr: "Metin, PDF, Word, Excel ya da CSV · dosya başına en fazla 8 MB" },
    wrongType: { en: "not a text, PDF, Word, Excel or CSV file", tr: "metin, PDF, Word, Excel ya da CSV dosyası değil" },
    list: { en: "Written e-mails", tr: "Yazılan e-postalar" },
    empty: { en: "Nothing written yet: write a few lines above.", tr: "Henüz yazılan yok: yukarıya birkaç satır yazın." },
    notSetUp: { en: "Set up the e-mail flows first: they need your flows, sender and service.", tr: "Önce e-posta akışlarını kurun: akışlarınızı, gönderen adresi ve servisinizi bilmesi gerekiyor." },
  },
  content: {
    title: { en: "Your month of content", tr: "Bir aylık içeriğiniz" },
    lede: {
      en: "Write the month and what's happening in it (a launch, a holiday, an event) and the bot plans every post: the idea, the hook, the edit, the words to say, the shots and the caption, with one shooting plan.",
      tr: "Ayı ve o ay olacakları yazın (lansman, bayram, etkinlik); bot her paylaşımı planlar: fikir, kanca, kurgu, söylenecek metin, çekimler ve açıklama; tüm çekimler tek planda.",
    },
    what: [
      { en: "The month (e.g. \"January\") and its special days", tr: "Ay (ör. \"Ocak\") ve özel günleri" },
      { en: "What you want to sell or announce", tr: "Satmak ya da duyurmak istedikleriniz" },
      { en: "Or a document with your plans (PDF, Word)", tr: "Ya da planlarınızı anlatan bir belge (PDF, Word)" },
    ],
    drop: { en: "Drop a document here", tr: "Belgeyi buraya bırakın" },
    kinds: { en: "Text, PDF or Word · 8 MB a file at most", tr: "Metin, PDF ya da Word · dosya başına en fazla 8 MB" },
    wrongType: { en: "not a text, PDF or Word file", tr: "metin, PDF ya da Word dosyası değil" },
    list: { en: "Your plans", tr: "Planlarınız" },
    empty: { en: "No plan yet: write a few lines above.", tr: "Henüz plan yok: yukarıya birkaç satır yazın." },
    notSetUp: { en: "Set up the content planner first: it needs your platforms, how often you post and who's on camera.", tr: "Önce içerik planını kurun: platformlarınızı, ne sıklıkla paylaştığınızı ve kameraya kimin çıkacağını bilmesi gerekiyor." },
  },
  creatives: {
    title: { en: "Your creative matrix", tr: "Kreatif matrisiniz" },
    lede: {
      en: "Write what this round is about (a product, an offer, a season) and the bot builds the matrix of your audiences and angles and writes every ad, checked against the platforms' limits. You set them up in your own ad account.",
      tr: "Bu turun konusunu yazın (ürün, teklif, sezon); bot kitleleriniz ve açılarınızdan matrisi kurar, her reklamı yazar ve platform sınırlarına göre kontrol eder. Reklamları kendi hesabınızda siz kurarsınız.",
    },
    what: [
      { en: "What you're advertising this time", tr: "Bu sefer neyin reklamını yaptığınız" },
      { en: "What customers say about you (real words only)", tr: "Müşterilerin sizin için söyledikleri (yalnızca gerçek sözler)" },
      { en: "Or a brief document (PDF, Word)", tr: "Ya da bir brif belgesi (PDF, Word)" },
    ],
    drop: { en: "Drop a document here", tr: "Belgeyi buraya bırakın" },
    kinds: { en: "Text, PDF or Word · 8 MB a file at most", tr: "Metin, PDF ya da Word · dosya başına en fazla 8 MB" },
    wrongType: { en: "not a text, PDF or Word file", tr: "metin, PDF ya da Word dosyası değil" },
    list: { en: "Your matrices", tr: "Matrisleriniz" },
    empty: { en: "No matrix yet: write a few lines above.", tr: "Henüz matris yok: yukarıya birkaç satır yazın." },
    notSetUp: { en: "Set up the creative matrix first: it needs your audiences and angles.", tr: "Önce kreatif matrisini kurun: kitlelerinizi ve açılarınızı bilmesi gerekiyor." },
  },
};

/** The brief box on the brand bots' desks: a few lines, saved as a text file and sent like one. */
export const briefCopy = {
  label: { en: "Your note for this time", tr: "Bu seferki notunuz" },
  placeholder: {
    website: { en: "e.g. We opened a second shop in Karşıyaka; weekdays 9–19.", tr: "ör. Karşıyaka'da ikinci şubemizi açtık; hafta içi 9–19." },
    emails: { en: "e.g. New winter mugs arrive on 5 January; 15% off for subscribers.", tr: "ör. Yeni kış kupaları 5 Ocak'ta geliyor; abonelere %15 indirim." },
    content: { en: "e.g. January: new season launch on the 10th, a workshop on the 20th.", tr: "ör. Ocak: 10'unda yeni sezon lansmanı, 20'sinde atölye etkinliği." },
    creatives: { en: "e.g. Valentine's gift set, 2 mugs in a box, until 14 February.", tr: "ör. Sevgililer Günü hediye seti, kutuda 2 kupa, 14 Şubat'a kadar." },
  },
  make: { en: "Make it", tr: "Hazırla" },
  making: { en: "Sending…", tr: "Gönderiliyor…" },
  short: { en: "Write at least a sentence.", tr: "En az bir cümle yazın." },
  or: { en: "or upload a document", tr: "ya da bir belge yükleyin" },
} as const;

export const brandBots = ["website", "emails", "content", "creatives"] as const;
export type BrandBot = (typeof brandBots)[number];
export const isBrandBot = (bot: string): bot is BrandBot => (brandBots as readonly string[]).includes(bot);

/** The customer assistant's connect page (components/bots/AssistantConnect.tsx). */
export const assistantConnectCopy = {
  title: { en: "Put your assistant on your website", tr: "Asistanınızı web sitenize koyun" },
  lede: {
    en: "Two ways in, nothing to install: one line of code on your website, or a chat link you share anywhere (Instagram bio, Google profile, a printed card).",
    tr: "Kurulum gerektirmeyen iki yol: web sitenize tek satır kod ya da her yerde paylaşabileceğiniz bir sohbet bağlantısı (Instagram profili, Google işletme profili, basılı bir kart).",
  },
  code: { en: "Website code", tr: "Web sitesi kodu" },
  codeHow: {
    en: "Paste it once before </body> on your site (or in your site builder's \"custom code\" box). The chat button appears in the corner.",
    tr: "Sitenizde </body> etiketinden önce bir kez yapıştırın (ya da site oluşturucunuzun \"özel kod\" alanına). Sohbet düğmesi köşede görünür.",
  },
  link: { en: "Chat link", tr: "Sohbet bağlantısı" },
  linkHow: { en: "Opens the chat on its own page, on any phone or computer.", tr: "Sohbeti kendi sayfasında açar, her telefonda ve bilgisayarda." },
  copy: { en: "Copy", tr: "Kopyala" },
  copied: { en: "Copied", tr: "Kopyalandı" },
  open: { en: "Open", tr: "Aç" },
  waiting: {
    en: "Your code and link appear here once the bot engine runs your assistant. Nothing is on your website until then.",
    tr: "Kodunuz ve bağlantınız, bot motoru asistanınızı çalıştırınca burada görünecek. O zamana kadar sitenizde hiçbir şey yok.",
  },
  unreachable: {
    en: "The bot engine didn't answer just now; try again in a minute.",
    tr: "Bot motoru az önce cevap vermedi; bir dakika sonra tekrar deneyin.",
  },
  notSetUp: {
    en: "Set up the customer assistant first: it answers from what you tell it about your business.",
    tr: "Önce müşteri asistanını kurun: işletmeniz hakkında anlattıklarınızla cevap verir.",
  },
} as const;
