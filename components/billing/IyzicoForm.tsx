"use client";

import { useEffect, useRef } from "react";

/**
 * iyzico's own form (checkout or card update). It arrives as a <script> block; running it draws
 * the form in #iyzipay-checkout-form. Its host is allowed by the CSP on these pages only
 * (next.config.ts).
 */
export function IyzicoForm({ content }: { content: string }) {
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!holder.current) return;
    const doc = new DOMParser().parseFromString(content, "text/html");
    const added: HTMLScriptElement[] = [];
    for (const old of doc.querySelectorAll("script")) {
      const s = document.createElement("script");
      if (old.src) s.src = old.src;
      else s.text = old.text;
      document.body.appendChild(s);
      added.push(s);
    }
    return () => added.forEach((s) => s.remove());
  }, [content]);
  return <div ref={holder} id="iyzipay-checkout-form" className="responsive" />;
}
