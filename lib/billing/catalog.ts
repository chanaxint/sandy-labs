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
 *   knowledge, products, grants), counted by the site when uploaded;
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
  /** Monthly, as shown; null until the owner sets it (never made up). */
  price: { amount: number; currency: "TRY" } | null;
  limits: Limits;
};

/** Monthly prices by package id, VAT included (docs/bot-pricing.md). */
const prices: Partial<Record<string, { amount: number; currency: "TRY" }>> = {
  money: { amount: 1490, currency: "TRY" },
  people: { amount: 990, currency: "TRY" },
  growth: { amount: 1190, currency: "TRY" },
};

/** Monthly limits by package id (docs/bot-pricing.md). */
const limits: Record<string, Limits> = {
  money: { documents: 200, chatReplies: 0, aiUsd: 15 },
  people: { documents: 50, chatReplies: 2000, aiUsd: 8 },
  growth: { documents: 150, chatReplies: 0, aiUsd: 12 },
};

export const offers: Offer[] = botPackages.map((p) => ({
  id: `bots-${p.id}`,
  name: p.name,
  feeling: p.feeling,
  bots: p.bots as BusinessBotId[],
  price: prices[p.id] ?? null,
  limits: limits[p.id] ?? noLimits,
}));

export const offerById = (id: string) => offers.find((o) => o.id === id) ?? null;
