/**
 * What can be subscribed to with a card: the bot packages (lib/site/botPackages.ts), each an
 * iyzico pricing plan the owner creates (scripts/billing/iyzico-plans.mjs). The monthly price
 * here is only what the page shows: the amount charged is the pricing plan's.
 *
 * Prices and monthly limits: proposed from the bots' measured model use (docs/bot-pricing.md:
 * what each kind of work costs on the Claude API, the margin, the planning exchange rate), to
 * be confirmed by the owner before the iyzico plans are made. A price shown here is only an
 * offer to buy once payments are open (`forSale`).
 * Pure: the pages, the routes and the unit tests read it.
 */
import type { BusinessBotId } from "@/lib/bots/ids";
import type { Localized } from "@/lib/i18n/types";
import { botPackages } from "@/lib/site/botPackages";

/** The free trial (owner's decision, December 2026): 7 days, no card, once per person and brand. */
export const trialDays = 7;

/**
 * What a package lets the bots do in one calendar month (Istanbul time):
 * - documents: files handed to the file bots (invoices, collections, quotes, reports,
 *   knowledge, products, grants) and the briefs given to the brand bots (website, emails,
 *   content, creatives), counted by the site when uploaded;
 * - chatReplies: the customer assistant's answers, counted by the bot engine;
 * - aiUsd: a safety stop on the model spend, kept by the bot engine (in US dollars, as the
 *   API bills); with the limits above it is not reached in normal use.
 */
export type Limits = { documents: number; chatReplies: number; aiUsd: number };

/** During the 7-day trial: enough to see every bot work on real files and real visitors. */
export const trialLimits: Limits = { documents: 20, chatReplies: 200, aiUsd: 2 };

/** With no plan: nothing runs (the bots are paused, see lib/data/botRunning.ts). */
export const noLimits: Limits = { documents: 0, chatReplies: 0, aiUsd: 0 };

export type Offer = {
  /** "bots-<package>", as stored (0006) and as iyzico's pricing plans are mapped */
  id: string;
  name: Localized;
  feeling: Localized;
  bots: BusinessBotId[];
  /**
   * Monthly, VAT included; null until the owner sets it (never made up). `eur` is the list
   * price; `try` is what iyzico charges (Turkish cards pay in lira, and a contract with a
   * Turkish resident is kept in lira, Decision 32), set from `eurTry` and rounded to 10 TL.
   */
  price: { eur: number; try: number } | null;
  limits: Limits;
};

/**
 * The euro rate the lira prices are set from (ECB reference, 11 December 2026: 55.41). Reviewed
 * before launch and every quarter; a new lira price needs a new iyzico plan (docs/bot-pricing.md).
 */
export const eurTry = 55.4;

/** The lira charged for a euro list price: at `eurTry`, rounded to 10 TL. */
export const liraFor = (eur: number) => Math.round((eur * eurTry) / 10) * 10;

/** Monthly list prices in euro by package id, VAT included (docs/bot-pricing.md). */
const prices: Partial<Record<string, number>> = { money: 29, people: 19, growth: 24, brand: 39 };

/** Monthly limits by package id (docs/bot-pricing.md). */
const limits: Record<string, Limits> = {
  money: { documents: 200, chatReplies: 0, aiUsd: 15 },
  people: { documents: 50, chatReplies: 2000, aiUsd: 8 },
  growth: { documents: 150, chatReplies: 0, aiUsd: 12 },
  // Each brief is a long piece of writing (a page, a month of posts, a set of flows).
  brand: { documents: 30, chatReplies: 0, aiUsd: 15 },
};

export const offers: Offer[] = botPackages.map((p) => ({
  id: `bots-${p.id}`,
  name: p.name,
  feeling: p.feeling,
  bots: p.bots as BusinessBotId[],
  price: prices[p.id] ? { eur: prices[p.id]!, try: liraFor(prices[p.id]!) } : null,
  limits: limits[p.id] ?? noLimits,
}));

export const offerById = (id: string) => offers.find((o) => o.id === id) ?? null;

/**
 * A set chosen bot by bot, opened by hand (/internal/customers, migration 0014): never sold
 * through iyzico. Its limits are those of every package holding one of its bots, added up.
 */
export const customOfferId = "bots-custom";

export function customLimits(bots: readonly string[]): Limits {
  const touched = offers.filter((o) => o.bots.some((b) => bots.includes(b)));
  return touched.reduce<Limits>(
    (sum, o) => ({ documents: sum.documents + o.limits.documents, chatReplies: sum.chatReplies + o.limits.chatReplies, aiUsd: sum.aiUsd + o.limits.aiUsd }),
    { ...noLimits },
  );
}
