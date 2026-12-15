import type { Metadata } from "next";
import { OrderDesk } from "@/components/bots/OrderDesk";
import type { DeskDocument } from "@/components/bots/DocumentParts";
import sample from "@/tests/unit/fixtures/orders/result.json";

export const metadata: Metadata = { title: "Order desk preview · Sandy Labs", robots: { index: false, follow: false } };

/**
 * The order desk's look (behind the Studio lock, proxy.ts) with the engine's own result for its
 * synthetic sample wholesaler (engine tests, tests/unit/fixtures/orders): files can be chosen and
 * matched here, but nothing is sent.
 */
export default function OrderDeskPreview() {
  const documents: DeskDocument[] = [
    { id: "preview", file_name: "siparis-verisi-20261215.json", status: "read", note: null, created_at: "2026-12-15T09:00:00Z", bytes: 4200, result: sample },
  ];
  return (
    <div className="min-h-dvh bg-ivory text-ink">
      <p className="bg-ink px-4 py-2 text-center text-[0.85rem] text-cream">Preview: a made-up wholesaler&apos;s result; nothing is sent.</p>
      <main className="mx-auto max-w-[72rem] px-5 py-12 md:px-10">
        <OrderDesk workspaceId="preview" state="engine_off" documents={documents} />
      </main>
    </div>
  );
}
