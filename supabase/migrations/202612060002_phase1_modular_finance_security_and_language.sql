-- Read Easy Buy Easy | Phase 1 modular finance, moderation and language services
-- Additive migration: safe to re-run; no existing rows, tables or buckets are dropped.
begin;

-- Public directory: keep email private while allowing public profile lookup.
create or replace view public.public_profiles
with (security_invoker = true)
as select id, display_name, avatar_url, bio, created_at, updated_at
from public.profiles;

drop policy if exists profiles_public_directory_read on public.profiles;
create policy profiles_public_directory_read on public.profiles
for select to anon, authenticated using (true);
revoke select on table public.profiles from anon, authenticated;
grant select (id, display_name, avatar_url, bio, created_at, updated_at)
on table public.profiles to anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;

-- Admin predicate is invoker-rights; authenticated users can check only their own admin row.
create or replace function public.is_app_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$
 select exists(select 1 from public.app_admins a where a.user_id=(select auth.uid()));
$$;
revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

-- 04 Payments: only trusted Edge Functions/webhooks write payment state.
create table if not exists public.payment_transactions (
 id uuid primary key default gen_random_uuid(),
 purchase_id uuid not null references public.purchases(id) on delete restrict,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 provider text not null, provider_payment_id text,
 idempotency_key text not null unique,
 amount numeric(14,2) not null check(amount>0),
 currency text not null check(char_length(currency)=3),
 status text not null default 'pending' check(status in ('pending','succeeded','failed','cancelled','refunded','partially_refunded')),
 provider_checkout_url text, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(provider,provider_payment_id)
);
create table if not exists public.payment_webhook_events (
 id uuid primary key default gen_random_uuid(), provider text not null,
 provider_event_id text not null, event_type text not null,
 payload jsonb not null default '{}'::jsonb,
 processing_status text not null default 'received' check(processing_status in ('received','processing','processed','failed','ignored')),
 error_message text, received_at timestamptz not null default now(), processed_at timestamptz,
 unique(provider,provider_event_id)
);
create table if not exists public.refunds (
 id uuid primary key default gen_random_uuid(),
 purchase_id uuid not null references public.purchases(id) on delete restrict,
 payment_transaction_id uuid references public.payment_transactions(id) on delete restrict,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 amount numeric(14,2) not null check(amount>0), currency text not null check(char_length(currency)=3),
 reason text not null default '',
 status text not null default 'requested' check(status in ('requested','approved','rejected','processing','succeeded','failed')),
 provider_refund_id text, created_at timestamptz not null default now(), processed_at timestamptz
);

-- 05 Commission: immutable split records; percentages remain in app_settings.
create table if not exists public.commission_entries (
 id uuid primary key default gen_random_uuid(),
 purchase_id uuid references public.purchases(id) on delete restrict,
 ad_earning_id uuid references public.ad_earnings(id) on delete restrict,
 content_id uuid references public.contents(id) on delete set null,
 seller_id uuid not null references auth.users(id) on delete restrict,
 gross_amount numeric(14,2) not null check(gross_amount>=0),
 commission_amount numeric(14,2) not null check(commission_amount>=0),
 seller_amount numeric(14,2) not null check(seller_amount>=0),
 commission_rate numeric(7,4) not null check(commission_rate between 0 and 100),
 currency text not null check(char_length(currency)=3),
 source_type text not null check(source_type in ('book_course_sale','digital_product_sale','ad_revenue')),
 created_at timestamptz not null default now(),
 check ((purchase_id is not null)::int + (ad_earning_id is not null)::int = 1)
);

-- 06 Wallet: ledger is authoritative; wallet_accounts is a server-maintained cache.
create table if not exists public.wallet_accounts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 currency text not null check(char_length(currency)=3),
 available_balance numeric(14,2) not null default 0 check(available_balance>=0),
 pending_balance numeric(14,2) not null default 0 check(pending_balance>=0),
 updated_at timestamptz not null default now(), unique(user_id,currency)
);
create table if not exists public.payout_methods (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null, provider_account_ref text not null,
 country_code text, currency text, display_label text not null default '',
 status text not null default 'pending' check(status in ('pending','verified','disabled','requires_action')),
 is_default boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(provider,provider_account_ref)
);
-- Store provider references only; never raw bank/card numbers.

-- 09 Copyright, moderation, translation and dubbing.
create table if not exists public.copyright_checks (
 id uuid primary key default gen_random_uuid(),
 content_id uuid not null references public.contents(id) on delete cascade,
 content_file_id uuid not null references public.content_files(id) on delete cascade,
 uploader_id uuid not null references auth.users(id) on delete cascade,
 sha256 text not null,
 status text not null default 'queued' check(status in ('queued','checking','clear','duplicate','failed','manual_review')),
 matched_file_id uuid references public.content_files(id) on delete set null,
 matched_content_id uuid references public.contents(id) on delete set null,
 checked_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.moderation_actions (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete restrict,
 target_user_id uuid references auth.users(id) on delete set null,
 content_id uuid references public.contents(id) on delete set null,
 report_id uuid references public.reports(id) on delete set null,
 action_type text not null check(action_type in ('content_removed','content_blocked','user_banned','user_unbanned','warning','report_resolved')),
 reason text not null default '', metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create table if not exists public.translation_jobs (
 id uuid primary key default gen_random_uuid(),
 requested_by uuid not null references auth.users(id) on delete cascade,
 content_id uuid references public.contents(id) on delete cascade,
 source_language text, target_language text not null, provider text,
 status text not null default 'queued' check(status in ('queued','processing','completed','failed','cancelled')),
 source_file_path text, result_file_path text, error_message text,
 created_at timestamptz not null default now(), completed_at timestamptz
);
create table if not exists public.dubbing_jobs (
 id uuid primary key default gen_random_uuid(),
 requested_by uuid not null references auth.users(id) on delete cascade,
 content_id uuid not null references public.contents(id) on delete cascade,
 source_language text, target_language text not null, provider text, voice_id text,
 status text not null default 'queued' check(status in ('queued','processing','completed','failed','cancelled')),
 source_file_path text, result_file_path text, error_message text,
 created_at timestamptz not null default now(), completed_at timestamptz
);

-- RLS and read-only client permissions. All inserts/updates are server-side only.
alter table public.payment_transactions enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.refunds enable row level security;
alter table public.commission_entries enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.payout_methods enable row level security;
alter table public.copyright_checks enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.translation_jobs enable row level security;
alter table public.dubbing_jobs enable row level security;

drop policy if exists payment_transactions_read_parties on public.payment_transactions;
create policy payment_transactions_read_parties on public.payment_transactions for select to authenticated
using(buyer_id=(select auth.uid()) or seller_id=(select auth.uid()) or public.is_app_admin());
drop policy if exists refunds_read_parties on public.refunds;
create policy refunds_read_parties on public.refunds for select to authenticated
using(buyer_id=(select auth.uid()) or seller_id=(select auth.uid()) or public.is_app_admin());
drop policy if exists commission_entries_read_seller_admin on public.commission_entries;
create policy commission_entries_read_seller_admin on public.commission_entries for select to authenticated
using(seller_id=(select auth.uid()) or public.is_app_admin());
drop policy if exists wallet_accounts_read_owner_admin on public.wallet_accounts;
create policy wallet_accounts_read_owner_admin on public.wallet_accounts for select to authenticated
using(user_id=(select auth.uid()) or public.is_app_admin());
drop policy if exists payout_methods_read_owner on public.payout_methods;
create policy payout_methods_read_owner on public.payout_methods for select to authenticated
using(user_id=(select auth.uid()) or public.is_app_admin());
drop policy if exists copyright_checks_read_uploader_admin on public.copyright_checks;
create policy copyright_checks_read_uploader_admin on public.copyright_checks for select to authenticated
using(uploader_id=(select auth.uid()) or public.is_app_admin());
drop policy if exists moderation_actions_read_admin on public.moderation_actions;
create policy moderation_actions_read_admin on public.moderation_actions for select to authenticated
using(public.is_app_admin());
drop policy if exists translation_jobs_read_owner on public.translation_jobs;
create policy translation_jobs_read_owner on public.translation_jobs for select to authenticated
using(requested_by=(select auth.uid()));
drop policy if exists dubbing_jobs_read_owner on public.dubbing_jobs;
create policy dubbing_jobs_read_owner on public.dubbing_jobs for select to authenticated
using(requested_by=(select auth.uid()));

revoke all on public.payment_transactions,public.payment_webhook_events,public.refunds,
 public.commission_entries,public.wallet_accounts,public.payout_methods,public.copyright_checks,
 public.moderation_actions,public.translation_jobs,public.dubbing_jobs from anon,authenticated;
grant select on public.payment_transactions,public.refunds,public.commission_entries,
 public.wallet_accounts,public.payout_methods,public.copyright_checks,public.moderation_actions,
 public.translation_jobs,public.dubbing_jobs to authenticated;

create index if not exists payment_transactions_buyer_created_idx on public.payment_transactions(buyer_id,created_at desc);
create index if not exists payment_transactions_seller_created_idx on public.payment_transactions(seller_id,created_at desc);
create index if not exists payment_transactions_purchase_idx on public.payment_transactions(purchase_id);
create index if not exists payment_webhook_events_status_idx on public.payment_webhook_events(processing_status,received_at);
create index if not exists refunds_buyer_created_idx on public.refunds(buyer_id,created_at desc);
create index if not exists refunds_seller_created_idx on public.refunds(seller_id,created_at desc);
create index if not exists commission_entries_seller_created_idx on public.commission_entries(seller_id,created_at desc);
create index if not exists commission_entries_purchase_idx on public.commission_entries(purchase_id);
create index if not exists wallet_accounts_user_idx on public.wallet_accounts(user_id);
create index if not exists payout_methods_user_idx on public.payout_methods(user_id);
create index if not exists copyright_checks_hash_idx on public.copyright_checks(sha256);
create index if not exists copyright_checks_content_idx on public.copyright_checks(content_id);
create index if not exists moderation_actions_target_created_idx on public.moderation_actions(target_user_id,created_at desc);
create index if not exists translation_jobs_owner_created_idx on public.translation_jobs(requested_by,created_at desc);
create index if not exists dubbing_jobs_owner_created_idx on public.dubbing_jobs(requested_by,created_at desc);

commit;
