-- The order suggestion bot (beta; docs/business-bots-platform.md "The order suggestion bot"): a
-- thirteenth bot, in the "Money matters" set. Its documents are the order desk's data files, made
-- in the customer's browser (sums per product and month; customers dropped before upload).
-- lib/db/types.ts and lib/bots/ids.ts mirror this.

alter table public.bot_installs drop constraint bot_installs_bot_check;
alter table public.bot_installs add constraint bot_installs_bot_check check (bot in (
  'assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants',
  'website', 'emails', 'content', 'creatives', 'orders'));

alter table public.bot_documents drop constraint bot_documents_bot_check;
alter table public.bot_documents add constraint bot_documents_bot_check check (bot in (
  'assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants',
  'website', 'emails', 'content', 'creatives', 'orders'));

alter table public.bot_subscriptions drop constraint bot_subscriptions_bots_check;
alter table public.bot_subscriptions add constraint bot_subscriptions_bots_check check (
  cardinality(bots) between 1 and 13
  and bots <@ array['assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants',
                    'website', 'emails', 'content', 'creatives', 'orders']::text[]
  and array_position(bots, null) is null);

alter table public.billing_checkouts drop constraint billing_checkouts_bots_check;
alter table public.billing_checkouts add constraint billing_checkouts_bots_check check (cardinality(bots) between 1 and 13);
