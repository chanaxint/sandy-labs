/**
 * What can be subscribed to with a card: the bot packages (lib/site/botPackages.ts), each an
 * iyzico pricing plan the owner creates (scripts/billing/iyzico-plans.mjs). The monthly price
 * here is only what the page shows: the amount charged is the pricing plan's. Prices are not
 * decided yet (`null`): the page says "Pricing announced at launch" and offers no checkout.
 * Pure: the pages, the routes and the unit tests read it.
 */
import type { BusinessBotId } from "@/lib/bots/ids";
import type { Localized } from "@/lib/i18n/types";
import { botPackages } from "@/lib/site/botPackages";

/** The free trial (owner's decision, December 2026): 7 days, no card, once per person and brand. */
export const trialDays = 7;

export type Offer = {
  /** "bots-<package>", as stored (0006) and as iyzico's pricing plans are mapped */
  id: string;
  name: Localized;
  feeling: Localized;
  bots: BusinessBotId[];
  /** Monthly, as shown; null until the owner sets it (never made up). */
  price: { amount: number; currency: "TRY" } | null;
};

/** The owner's prices, by package id. Empty until decided. */
const prices: Partial<Record<string, { amount: number; currency: "TRY" }>> = {};

export const offers: Offer[] = botPackages.map((p) => ({
  id: `bots-${p.id}`,
  name: p.name,
  feeling: p.feeling,
  bots: p.bots as BusinessBotId[],
  price: prices[p.id] ?? null,
}));

export const offerById = (id: string) => offers.find((o) => o.id === id) ?? null;
