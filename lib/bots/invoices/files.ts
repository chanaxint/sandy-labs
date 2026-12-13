/** The files the invoices desk takes (pure: the upload route and the unit tests). */

/** What an invoice can arrive as: a PDF, a photo, or an e-Fatura's XML. */
export const invoiceTypes: Record<string, string[]> = {
  "application/pdf": ["pdf"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/heic": ["heic"],
  "application/xml": ["xml"],
  "text/xml": ["xml"],
};

/** The file's type if the invoice reader takes it (the reported type must match the extension). */
export function invoiceFileType(name: string, reported: string): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const type = reported.toLowerCase();
  if (invoiceTypes[type]?.includes(ext)) return type;
  // Browsers often send no type (or a generic one) for .xml and .heic.
  if (!type || type === "application/octet-stream") {
    if (ext === "xml") return "application/xml";
    if (ext === "heic") return "image/heic";
  }
  return null;
}
