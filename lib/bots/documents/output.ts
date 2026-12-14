/**
 * Helpers for a bot's output on the page (components/bots/BotOutput.tsx). Pure.
 */

/** One CSV cell: quoted when needed, and never read by Excel as a formula. */
function csvCell(v: string): string {
  let t = v.replace(/\r?\n/g, " ");
  if (/^[=+\-@\t]/.test(t)) t = `'${t}`;
  return /[";]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** A bot's table as a CSV that Excel in Turkish opens as it is (semicolons, UTF-8 with its mark). */
export function tableCsv(columns: string[], rows: string[][]): string {
  return `﻿${[columns, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n")}\r\n`;
}

/** A WhatsApp link that opens the chat with the message written in (the customer presses send). */
export function whatsappHref(phone: string, text: string): string | null {
  return /^\d{10,15}$/.test(phone) ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null;
}

/** An e-mail with the message written in (the customer's own mail app sends it). */
export function mailHref(email: string, subject: string, text: string): string | null {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` : null;
}

/** A file name from a title: letters, digits and dashes. */
export function fileNameFrom(title: string, ext: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${base || "sonuc"}.${ext}`;
}
