/** Words for the invoices desk (components/bots/InvoiceDesk.tsx). */
import type { BotDocumentStatus } from "@/lib/db/types";

export const invoiceDeskCopy = {
  eyebrow: { en: "Invoice reader", tr: "Fatura okuyucu" },
  title: { en: "Invoices", tr: "Faturalar" },
  lede: {
    en: "Drop your invoices here: PDFs, photos or e-Fatura XML files, as many as you like. Each one is read and checked, and you download them all as one Excel.",
    tr: "Faturalarınızı buraya bırakın: PDF, fotoğraf ya da e-Fatura XML dosyaları, istediğiniz kadar. Her biri okunur ve kontrol edilir, hepsini tek bir Excel olarak indirirsiniz.",
  },
  drop: { en: "Drop invoices here", tr: "Faturaları buraya bırakın" },
  dropActive: { en: "Let go to upload", tr: "Bırakın, yüklensin" },
  or: { en: "or", tr: "ya da" },
  choose: { en: "Choose files", tr: "Dosya seçin" },
  photo: { en: "Take a photo", tr: "Fotoğraf çekin" },
  kinds: { en: "PDF, JPG, PNG, HEIC or XML · 8 MB a file at most", tr: "PDF, JPG, PNG, HEIC ya da XML · dosya başına en fazla 8 MB" },
  uploading: { en: "Uploading {n} of {total}…", tr: "{total} dosyadan {n}. yükleniyor…" },
  added: { en: "{n} added", tr: "{n} eklendi" },
  duplicates: { en: "{n} already here (not added twice)", tr: "{n} zaten vardı (iki kez eklenmedi)" },
  refused: { en: "{n} couldn't be added", tr: "{n} eklenemedi" },
  refusedWhy: {
    file_type: { en: "not a PDF, photo or XML", tr: "PDF, fotoğraf ya da XML değil" },
    too_large: { en: "larger than 8 MB", tr: "8 MB'tan büyük" },
    rate_limited: { en: "too many at once, try again in a while", tr: "aynı anda çok fazla, biraz sonra tekrar deneyin" },
    other: { en: "something went wrong", tr: "bir şeyler ters gitti" },
  },
  engineOff: {
    en: "The bot engine isn't connected yet: your invoices are kept here safely and are read as soon as it is. Nothing is read until then.",
    tr: "Bot motoru henüz bağlı değil: faturalarınız burada güvenle saklanıyor ve motor bağlanınca okunacak. O zamana kadar hiçbiri okunmuyor.",
  },
  notLive: {
    en: "This bot isn't running yet (its setup waits for the bot engine). Invoices you add now are read once it runs.",
    tr: "Bu bot henüz çalışmıyor (kurulumu bot motorunu bekliyor). Şimdi eklediğiniz faturalar bot çalışınca okunacak.",
  },
  notSetUp: { en: "Set up the invoice reader first: it needs to know your company and how you keep your books.", tr: "Önce fatura okuyucuyu kurun: firmanızı ve muhasebenizi nasıl tuttuğunuzu bilmesi gerekiyor." },
  setUp: { en: "Set up the invoice reader", tr: "Fatura okuyucuyu kur" },
  list: { en: "Your invoices", tr: "Faturalarınız" },
  empty: { en: "No invoices yet.", tr: "Henüz fatura yok." },
  export: { en: "Download as Excel", tr: "Excel olarak indir" },
  exportNone: { en: "The Excel comes once invoices are read.", tr: "Excel, faturalar okununca hazır olur." },
  remove: { en: "Remove", tr: "Kaldır" },
  removeLabel: { en: "Remove {name}", tr: "{name} dosyasını kaldır" },
  status: {
    waiting: { en: "Waiting for the bot engine", tr: "Bot motorunu bekliyor" },
    queued: { en: "In line", tr: "Sırada" },
    reading: { en: "Reading…", tr: "Okunuyor…" },
    read: { en: "Read", tr: "Okundu" },
    failed: { en: "Couldn't be read", tr: "Okunamadı" },
  } satisfies Record<BotDocumentStatus, { en: string; tr: string }>,
  fields: {
    supplier: { en: "Supplier", tr: "Tedarikçi" },
    number: { en: "No.", tr: "No" },
    date: { en: "Date", tr: "Tarih" },
    net: { en: "Net", tr: "Matrah" },
    vat: { en: "VAT", tr: "KDV" },
    total: { en: "Total", tr: "Toplam" },
  },
  back: { en: "All bots", tr: "Tüm botlar" },
} as const;
