-- Four more bots (docs/business-bots-platform.md "The brand bots"): website, emails, content,
-- creatives. They take a typed brief or a document like the file bots, and what they make is
-- bigger (a whole web page, a month of content), so a read document's result may now be up to
-- 1 MB, the same bound as the engine's results route. lib/db/types.ts mirrors this.

alter table public.bot_installs drop constraint bot_installs_bot_check;
alter table public.bot_installs add constraint bot_installs_bot_check check (bot in (
  'assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants',
  'website', 'emails', 'content', 'creatives'));

alter table public.bot_documents drop constraint bot_documents_bot_check;
alter table public.bot_documents add constraint bot_documents_bot_check check (bot in (
  'assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants',
  'website', 'emails', 'content', 'creatives'));

alter table public.bot_documents drop constraint bot_documents_result_check;
alter table public.bot_documents add constraint bot_documents_result_check check (
  result is null or (jsonb_typeof(result) = 'object' and pg_column_size(result) <= 1048576));

alter table public.bot_subscriptions drop constraint bot_subscriptions_bots_check;
alter table public.bot_subscriptions add constraint bot_subscriptions_bots_check check (
  cardinality(bots) between 1 and 12
  and bots <@ array['assistant', 'invoices', 'collections', 'quotes', 'reports', 'knowledge', 'products', 'grants',
                    'website', 'emails', 'content', 'creatives']::text[]
  and array_position(bots, null) is null);

alter table public.billing_checkouts drop constraint billing_checkouts_bots_check;
alter table public.billing_checkouts add constraint billing_checkouts_bots_check check (cardinality(bots) between 1 and 12);
