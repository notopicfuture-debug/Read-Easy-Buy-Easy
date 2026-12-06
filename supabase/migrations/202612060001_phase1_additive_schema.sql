-- Read Easy Buy Easy | Phase 1 additive schema
-- Safe to re-run. Existing tables, policies, buckets and data are not dropped.
begin;

create extension if not exists pgcrypto;

do $$ begin
  create type public.content_type as enum (
    'book', 'book_course', 'course', 'digital_product',
    'digital_product_video', 'video', 'short'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.content_status as enum ('draft','processing','published','blocked','removed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.purchase_status as enum ('pending','paid','failed','refunded','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.price_kind as enum ('free','paid');
exception when duplicate_object then null; end $$;

-- Admin membership is managed only by trusted project administrators.
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_admins a
    where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to anon, authenticated;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  content_group text not null default 'all',
  icon text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.contents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  legacy_post_id uuid references public.content_posts(id) on delete set null,
  content_type public.content_type not null,
  title text not null,
  description text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  category_name text not null default '',
  author_name text not null default '',
  thumbnail_path text,
  status public.content_status not null default 'draft',
  view_count bigint not null default 0 check (view_count >= 0),
  like_count bigint not null default 0 check (like_count >= 0),
  comment_count bigint not null default 0 check (comment_count >= 0),
  connector_count_snapshot bigint not null default 0 check (connector_count_snapshot >= 0),
  content_hash text,
  hash_checked_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.content_files (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  bucket_id text not null default 'paid-content',
  storage_path text not null,
  original_filename text not null,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  sha256 text,
  file_role text not null default 'primary',
  is_downloadable boolean not null default true,
  created_at timestamptz not null default now(),
  unique(bucket_id, storage_path)
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null unique references public.contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text,
  external_video_url text,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  aspect_ratio text not null default '16:9',
  captions_available boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null unique references public.contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  pdf_file_id uuid references public.content_files(id) on delete set null,
  page_count integer check (page_count is null or page_count > 0),
  language_code text,
  created_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null unique references public.contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  total_lessons integer not null default 0 check (total_lessons >= 0),
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  video_id uuid references public.videos(id) on delete set null,
  lesson_order integer not null default 0,
  is_preview boolean not null default false,
  created_at timestamptz not null default now(),
  unique(course_id, lesson_order)
);

create table if not exists public.digital_products (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null unique references public.contents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  delivery_mode text not null default 'download' check (delivery_mode in ('download','online','both')),
  access_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.prices (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  seller_id uuid not null references auth.users(id) on delete cascade,
  price_kind public.price_kind not null default 'paid',
  amount numeric(14,2) not null default 0 check (amount >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  country_code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((price_kind = 'free' and amount = 0) or price_kind = 'paid')
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete restrict,
  buyer_id uuid not null references auth.users(id) on delete restrict,
  seller_id uuid not null references auth.users(id) on delete restrict,
  price_id uuid references public.prices(id) on delete set null,
  amount_gross numeric(14,2) not null check (amount_gross >= 0),
  currency text not null check (char_length(currency) = 3),
  platform_fee numeric(14,2) not null default 0 check (platform_fee >= 0),
  seller_net numeric(14,2) not null default 0 check (seller_net >= 0),
  status public.purchase_status not null default 'pending',
  payment_provider text,
  provider_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique(payment_provider, provider_reference)
);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(content_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.views (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  viewer_id uuid references auth.users(id) on delete set null,
  session_key text,
  watch_seconds integer not null default 0 check (watch_seconds >= 0),
  created_at timestamptz not null default now()
);

-- The existing public.connections table is intentionally reused, not recreated.
-- Its connector_id -> creator_id relationship and existing policies remain intact.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  content_id uuid references public.contents(id) on delete cascade,
  reported_user_id uuid references auth.users(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (content_id is not null or reported_user_id is not null)
);

create table if not exists public.notifications_v2 (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  content_id uuid references public.contents(id) on delete cascade,
  notification_type text not null,
  title text not null default '',
  message text not null default '',
  payload jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  content_id uuid references public.contents(id) on delete set null,
  purchase_id uuid references public.purchases(id) on delete set null,
  payout_id uuid,
  entry_type text not null check (entry_type in ('sale_credit','ad_credit','platform_fee','withdrawal_debit','refund_debit','adjustment')),
  amount numeric(14,2) not null,
  currency text not null check (char_length(currency) = 3),
  description text not null default '',
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (char_length(currency) = 3),
  payout_provider text,
  provider_reference text,
  status text not null default 'requested' check (status in ('requested','processing','paid','failed','cancelled')),
  failure_reason text,
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  unique(payout_provider, provider_reference)
);

alter table public.wallet_ledger
  drop constraint if exists wallet_ledger_payout_id_fkey;
alter table public.wallet_ledger
  add constraint wallet_ledger_payout_id_fkey
  foreign key (payout_id) references public.payouts(id) on delete set null;

create table if not exists public.ad_earnings (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.contents(id) on delete cascade,
  creator_id uuid not null references auth.users(id) on delete restrict,
  gross_amount numeric(14,4) not null check (gross_amount >= 0),
  creator_amount numeric(14,4) not null check (creator_amount >= 0),
  platform_amount numeric(14,4) not null check (platform_amount >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  ad_network text,
  external_reference text unique,
  earning_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  description text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.bans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  status text not null default 'active' check (status in ('active','lifted')),
  banned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  lifted_at timestamptz
);

-- Defaults are stored in the database; application code must read these values.
insert into public.app_settings(key,value,description) values
 ('commission_book_course','5'::jsonb,'Platform commission percentage for paid books and courses'),
 ('commission_digital_product','10'::jsonb,'Platform commission percentage for digital products'),
 ('ad_share_creator','60'::jsonb,'Creator share percentage of eligible ad revenue'),
 ('ad_share_platform','40'::jsonb,'Platform share percentage of eligible ad revenue'),
 ('ad_min_connectors','1000'::jsonb,'Minimum connectors required before ads are enabled'),
 ('minimum_withdrawal_amount','10'::jsonb,'Minimum wallet withdrawal amount; currency handled by payout rules')
on conflict (key) do nothing;

-- Indexes
create index if not exists contents_owner_created_idx on public.contents(owner_id, created_at desc);
create index if not exists contents_status_published_idx on public.contents(status, published_at desc);
create index if not exists contents_type_category_idx on public.contents(content_type, category_id, status);
create index if not exists contents_popularity_idx on public.contents(status, view_count desc, like_count desc);
create index if not exists content_files_content_idx on public.content_files(content_id);
create index if not exists content_files_hash_idx on public.content_files(sha256) where sha256 is not null;
create index if not exists videos_owner_idx on public.videos(owner_id);
create index if not exists books_owner_idx on public.books(owner_id);
create index if not exists courses_owner_idx on public.courses(owner_id);
create index if not exists lessons_course_order_idx on public.course_lessons(course_id, lesson_order);
create index if not exists digital_products_owner_idx on public.digital_products(owner_id);
create index if not exists prices_content_active_idx on public.prices(content_id, is_active);
create index if not exists purchases_buyer_created_idx on public.purchases(buyer_id, created_at desc);
create index if not exists purchases_seller_created_idx on public.purchases(seller_id, created_at desc);
create index if not exists purchases_content_status_idx on public.purchases(content_id, status);
create index if not exists likes_content_created_idx on public.likes(content_id, created_at desc);
create index if not exists comments_content_created_idx on public.comments(content_id, created_at desc);
create index if not exists views_content_created_idx on public.views(content_id, created_at desc);
create index if not exists reports_status_created_idx on public.reports(status, created_at desc);
create index if not exists notifications_v2_recipient_created_idx on public.notifications_v2(recipient_id, created_at desc);
create index if not exists wallet_ledger_user_created_idx on public.wallet_ledger(user_id, created_at desc);
create index if not exists payouts_user_created_idx on public.payouts(user_id, requested_at desc);
create index if not exists ad_earnings_creator_date_idx on public.ad_earnings(creator_id, earning_date desc);
create index if not exists bans_user_status_idx on public.bans(user_id, status);

-- Updated-at triggers for newly added mutable tables.
create or replace function public.set_phase1_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end; $$;

drop trigger if exists contents_set_updated_at on public.contents;
create trigger contents_set_updated_at before update on public.contents
for each row execute function public.set_phase1_updated_at();

drop trigger if exists prices_set_updated_at on public.prices;
create trigger prices_set_updated_at before update on public.prices
for each row execute function public.set_phase1_updated_at();

drop trigger if exists comments_set_updated_at on public.comments;
create trigger comments_set_updated_at before update on public.comments
for each row execute function public.set_phase1_updated_at();

-- RLS is explicitly enabled for every newly created table.
alter table public.app_admins enable row level security;
alter table public.categories enable row level security;
alter table public.contents enable row level security;
alter table public.content_files enable row level security;
alter table public.videos enable row level security;
alter table public.books enable row level security;
alter table public.courses enable row level security;
alter table public.course_lessons enable row level security;
alter table public.digital_products enable row level security;
alter table public.prices enable row level security;
alter table public.purchases enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.views enable row level security;
alter table public.reports enable row level security;
alter table public.notifications_v2 enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.payouts enable row level security;
alter table public.ad_earnings enable row level security;
alter table public.app_settings enable row level security;
alter table public.bans enable row level security;

-- Remove only policies owned by this migration, then recreate idempotently.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname='public'
      and policyname like 'phase1_%'
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

create policy phase1_admins_read_self on public.app_admins
for select to authenticated using (user_id = (select auth.uid()) or public.is_app_admin());

create policy phase1_categories_read_active on public.categories
for select to anon, authenticated using (is_active or public.is_app_admin());
create policy phase1_categories_admin_all on public.categories
for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());

create policy phase1_contents_public_read on public.contents
for select to anon, authenticated
using (status = 'published' or owner_id = (select auth.uid()) or public.is_app_admin());
create policy phase1_contents_owner_insert on public.contents
for insert to authenticated with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.creator_pages cp where cp.user_id = (select auth.uid()))
  and not exists (select 1 from public.bans b where b.user_id = (select auth.uid()) and b.status='active')
);
create policy phase1_contents_owner_update on public.contents
for update to authenticated using (owner_id = (select auth.uid()) or public.is_app_admin())
with check (owner_id = (select auth.uid()) or public.is_app_admin());
create policy phase1_contents_owner_delete on public.contents
for delete to authenticated using (owner_id = (select auth.uid()) or public.is_app_admin());

create policy phase1_content_files_read on public.content_files
for select to authenticated using (
  owner_id = (select auth.uid())
  or public.is_app_admin()
  or exists (
    select 1 from public.purchases p
    where p.content_id = content_files.content_id
      and p.buyer_id = (select auth.uid())
      and p.status = 'paid'
  )
);
create policy phase1_content_files_owner_insert on public.content_files
for insert to authenticated with check (owner_id = (select auth.uid()));
create policy phase1_content_files_owner_update on public.content_files
for update to authenticated using (owner_id = (select auth.uid()) or public.is_app_admin())
with check (owner_id = (select auth.uid()) or public.is_app_admin());
create policy phase1_content_files_owner_delete on public.content_files
for delete to authenticated using (owner_id = (select auth.uid()) or public.is_app_admin());

create policy phase1_videos_read on public.videos
for select to anon, authenticated using (
  exists (select 1 from public.contents c where c.id=content_id and c.status='published')
  or owner_id=(select auth.uid()) or public.is_app_admin()
);
create policy phase1_videos_owner_insert on public.videos
for insert to authenticated with check (owner_id=(select auth.uid()));
create policy phase1_videos_owner_update on public.videos
for update to authenticated using (owner_id=(select auth.uid()) or public.is_app_admin())
with check (owner_id=(select auth.uid()) or public.is_app_admin());
create policy phase1_videos_owner_delete on public.videos
for delete to authenticated using (owner_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_books_read on public.books
for select to anon, authenticated using (
  exists (select 1 from public.contents c where c.id=content_id and c.status='published')
  or owner_id=(select auth.uid()) or public.is_app_admin()
);
create policy phase1_books_owner_all on public.books
for all to authenticated using (owner_id=(select auth.uid()) or public.is_app_admin())
with check (owner_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_courses_read on public.courses
for select to anon, authenticated using (
  exists (select 1 from public.contents c where c.id=content_id and c.status='published')
  or owner_id=(select auth.uid()) or public.is_app_admin()
);
create policy phase1_courses_owner_all on public.courses
for all to authenticated using (owner_id=(select auth.uid()) or public.is_app_admin())
with check (owner_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_lessons_read on public.course_lessons
for select to anon, authenticated using (
  is_preview
  or exists (
    select 1 from public.courses co join public.contents c on c.id=co.content_id
    where co.id=course_id and c.status='published'
  )
  or owner_id=(select auth.uid()) or public.is_app_admin()
);
create policy phase1_lessons_owner_all on public.course_lessons
for all to authenticated using (owner_id=(select auth.uid()) or public.is_app_admin())
with check (owner_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_digital_products_read on public.digital_products
for select to anon, authenticated using (
  exists (select 1 from public.contents c where c.id=content_id and c.status='published')
  or owner_id=(select auth.uid()) or public.is_app_admin()
);
create policy phase1_digital_products_owner_all on public.digital_products
for all to authenticated using (owner_id=(select auth.uid()) or public.is_app_admin())
with check (owner_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_prices_read_active on public.prices
for select to anon, authenticated using (is_active or seller_id=(select auth.uid()) or public.is_app_admin());
create policy phase1_prices_owner_all on public.prices
for all to authenticated using (seller_id=(select auth.uid()) or public.is_app_admin())
with check (seller_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_purchases_read_parties on public.purchases
for select to authenticated using (
  buyer_id=(select auth.uid()) or seller_id=(select auth.uid()) or public.is_app_admin()
);
-- Purchases are created/updated only by trusted payment Edge Functions (service role).

create policy phase1_likes_read on public.likes
for select to anon, authenticated using (true);
create policy phase1_likes_insert_self on public.likes
for insert to authenticated with check (user_id=(select auth.uid()));
create policy phase1_likes_delete_self on public.likes
for delete to authenticated using (user_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_comments_read on public.comments
for select to anon, authenticated using (true);
create policy phase1_comments_insert_self on public.comments
for insert to authenticated with check (
  user_id=(select auth.uid())
  and not exists (select 1 from public.bans b where b.user_id=(select auth.uid()) and b.status='active')
);
create policy phase1_comments_update_self on public.comments
for update to authenticated using (user_id=(select auth.uid()) or public.is_app_admin())
with check (user_id=(select auth.uid()) or public.is_app_admin());
create policy phase1_comments_delete_self on public.comments
for delete to authenticated using (user_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_views_read_owner_admin on public.views
for select to authenticated using (
  viewer_id=(select auth.uid())
  or exists (select 1 from public.contents c where c.id=content_id and c.owner_id=(select auth.uid()))
  or public.is_app_admin()
);
create policy phase1_views_insert on public.views
for insert to anon, authenticated with check (
  viewer_id is null or viewer_id=(select auth.uid())
);

create policy phase1_reports_insert_self on public.reports
for insert to authenticated with check (reporter_id=(select auth.uid()));
create policy phase1_reports_read_reporter_admin on public.reports
for select to authenticated using (reporter_id=(select auth.uid()) or public.is_app_admin());
create policy phase1_reports_admin_update on public.reports
for update to authenticated using (public.is_app_admin()) with check (public.is_app_admin());

create policy phase1_notifications_read_self on public.notifications_v2
for select to authenticated using (recipient_id=(select auth.uid()) or public.is_app_admin());
create policy phase1_notifications_update_self on public.notifications_v2
for update to authenticated using (recipient_id=(select auth.uid()))
with check (recipient_id=(select auth.uid()));

create policy phase1_wallet_read_self_admin on public.wallet_ledger
for select to authenticated using (user_id=(select auth.uid()) or public.is_app_admin());
-- Ledger rows are append-only and written by trusted Edge Functions only.

create policy phase1_payouts_read_self_admin on public.payouts
for select to authenticated using (user_id=(select auth.uid()) or public.is_app_admin());
-- Payout requests and status transitions are handled by trusted Edge Functions only.

create policy phase1_ad_earnings_read_creator_admin on public.ad_earnings
for select to authenticated using (creator_id=(select auth.uid()) or public.is_app_admin());

create policy phase1_settings_read on public.app_settings
for select to anon, authenticated using (true);
create policy phase1_settings_admin_write on public.app_settings
for all to authenticated using (public.is_app_admin()) with check (public.is_app_admin());

create policy phase1_bans_read_self_admin on public.bans
for select to authenticated using (user_id=(select auth.uid()) or public.is_app_admin());
-- Ban creation/lifting is admin-only through trusted server operations.

-- Create dedicated buckets without changing the existing creator-media bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('public-thumbnails','public-thumbnails',true,10485760,
  array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('paid-content','paid-content',false,1073741824,null)
on conflict (id) do nothing;

-- Storage policies apply only to the two new buckets.
drop policy if exists phase1_thumbnails_public_read on storage.objects;
create policy phase1_thumbnails_public_read on storage.objects
for select to anon, authenticated using (bucket_id='public-thumbnails');

drop policy if exists phase1_thumbnails_owner_insert on storage.objects;
create policy phase1_thumbnails_owner_insert on storage.objects
for insert to authenticated with check (
  bucket_id='public-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text
);

drop policy if exists phase1_thumbnails_owner_update on storage.objects;
create policy phase1_thumbnails_owner_update on storage.objects
for update to authenticated using (
  bucket_id='public-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text
) with check (
  bucket_id='public-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text
);

drop policy if exists phase1_thumbnails_owner_delete on storage.objects;
create policy phase1_thumbnails_owner_delete on storage.objects
for delete to authenticated using (
  bucket_id='public-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text
);

drop policy if exists phase1_paid_content_owner_insert on storage.objects;
create policy phase1_paid_content_owner_insert on storage.objects
for insert to authenticated with check (
  bucket_id='paid-content' and (storage.foldername(name))[1]=(select auth.uid())::text
);

drop policy if exists phase1_paid_content_read_authorized on storage.objects;
create policy phase1_paid_content_read_authorized on storage.objects
for select to authenticated using (
  bucket_id='paid-content'
  and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or public.is_app_admin()
    or exists (
      select 1 from public.purchases p
      where p.content_id::text=(storage.foldername(name))[2]
        and p.buyer_id=(select auth.uid())
        and p.status='paid'
    )
  )
);

drop policy if exists phase1_paid_content_owner_update on storage.objects;
create policy phase1_paid_content_owner_update on storage.objects
for update to authenticated using (
  bucket_id='paid-content' and (storage.foldername(name))[1]=(select auth.uid())::text
) with check (
  bucket_id='paid-content' and (storage.foldername(name))[1]=(select auth.uid())::text
);

drop policy if exists phase1_paid_content_owner_delete on storage.objects;
create policy phase1_paid_content_owner_delete on storage.objects
for delete to authenticated using (
  bucket_id='paid-content' and (storage.foldername(name))[1]=(select auth.uid())::text
);

-- Popularity feed. RLS still applies because this is SECURITY INVOKER.
create or replace function public.get_home_feed(p_limit integer default 20, p_offset integer default 0)
returns table (
  id uuid,
  owner_id uuid,
  content_type public.content_type,
  title text,
  description text,
  category_id uuid,
  category_name text,
  author_name text,
  thumbnail_path text,
  view_count bigint,
  like_count bigint,
  comment_count bigint,
  published_at timestamptz,
  created_at timestamptz,
  popularity_score numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.owner_id, c.content_type, c.title, c.description,
         c.category_id, c.category_name, c.author_name, c.thumbnail_path,
         c.view_count, c.like_count, c.comment_count, c.published_at,
         c.created_at,
         (c.view_count::numeric + c.like_count::numeric * 3 + c.comment_count::numeric * 2) as popularity_score
  from public.contents c
  where c.status='published'
  order by popularity_score desc, c.published_at desc nulls last, c.created_at desc
  limit greatest(1, least(coalesce(p_limit,20),50))
  offset greatest(coalesce(p_offset,0),0);
$$;

grant execute on function public.get_home_feed(integer,integer) to anon, authenticated;

commit;
