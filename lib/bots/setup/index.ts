/** The setup flows by bot id (the ids of lib/ecosystem/bots.ts). */
import { assistantSetup } from "@/lib/bots/setup/assistant";
import { collectionsSetup } from "@/lib/bots/setup/collections";
import { contentSetup } from "@/lib/bots/setup/content";
import { creativesSetup } from "@/lib/bots/setup/creatives";
import { emailsSetup } from "@/lib/bots/setup/emails";
import { grantsSetup } from "@/lib/bots/setup/grants";
import { invoicesSetup } from "@/lib/bots/setup/invoices";
import { knowledgeSetup } from "@/lib/bots/setup/knowledge";
import { ordersSetup } from "@/lib/bots/setup/orders";
import { productsSetup } from "@/lib/bots/setup/products";
import { quotesSetup } from "@/lib/bots/setup/quotes";
import { reportsSetup } from "@/lib/bots/setup/reports";
import { websiteSetup } from "@/lib/bots/setup/website";
import type { BotSetup } from "@/lib/bots/setup/types";

export const botSetups: Record<string, BotSetup> = {
  invoices: invoicesSetup,
  collections: collectionsSetup,
  quotes: quotesSetup,
  reports: reportsSetup,
  assistant: assistantSetup,
  knowledge: knowledgeSetup,
  products: productsSetup,
  grants: grantsSetup,
  website: websiteSetup,
  emails: emailsSetup,
  content: contentSetup,
  creatives: creativesSetup,
  orders: ordersSetup,
};
