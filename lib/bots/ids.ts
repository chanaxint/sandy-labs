/**
 * The business bots' ids, as the database knows them (db/migrations/0004
 * bot_installs.bot) and as their setups are keyed (lib/bots/setup/index.ts).
 */
export const businessBotIds = ["assistant", "invoices", "collections", "quotes", "reports", "knowledge", "products", "grants", "website", "emails", "content", "creatives", "orders"] as const;
export type BusinessBotId = (typeof businessBotIds)[number];

export function isBusinessBotId(id: string): id is BusinessBotId {
  return (businessBotIds as readonly string[]).includes(id);
}
