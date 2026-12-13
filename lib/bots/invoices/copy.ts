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
  kinds: { en: "PDF, JPG, PNG, HEIC or XML · 8 MB a file at most", tr: "PDF, JPG, PNG, HEIC ya da XML · dosya başına en fazla 8 MB" },
  wrongType: { en: "not a PDF, photo or XML", tr: "PDF, fotoğraf ya da XML değil" },
  notSetUp: { en: "Set up the invoice reader first: it needs to know your company and how you keep your books.", tr: "Önce fatura okuyucuyu kurun: firmanızı ve muhasebenizi nasıl tuttuğunuzu bilmesi gerekiyor." },
  setUp: { en: "Set up the invoice reader", tr: "Fatura okuyucuyu kur" },
  list: { en: "Your invoices", tr: "Faturalarınız" },
  empty: { en: "No invoices yet.", tr: "Henüz fatura yok." },
  export: { en: "Download as Excel", tr: "Excel olarak indir" },
  exportNone: { en: "The Excel comes once invoices are read.", tr: "Excel, faturalar okununca hazır olur." },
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
