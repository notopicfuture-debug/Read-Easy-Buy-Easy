-- Country-specific checkout and creator product-sales withdrawal policy.
create table if not exists public.country_finance_policies (
  country_code text primary key check (country_code ~ '^[A-Z]{2}$'),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  checkout_enabled boolean not null default true,
  checkout_card_enabled boolean not null default false,
  checkout_bank_enabled boolean not null default false,
  checkout_local_enabled boolean not null default false,
  payout_enabled boolean not null default false,
  payout_bank_enabled boolean not null default false,
  payout_local_enabled boolean not null default false,
  minimum_withdrawal numeric(20,4),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  constraint country_finance_minimum_nonnegative check (minimum_withdrawal is null or minimum_withdrawal >= 0)
);
alter table public.country_finance_policies enable row level security;
drop policy if exists "Admins manage country finance policies" on public.country_finance_policies;
drop policy if exists "Public can read enabled country finance policies" on public.country_finance_policies;
drop policy if exists "Country finance policy read" on public.country_finance_policies;
drop policy if exists "Country finance policy insert" on public.country_finance_policies;
drop policy if exists "Country finance policy update" on public.country_finance_policies;
drop policy if exists "Country finance policy delete" on public.country_finance_policies;
create policy "Country finance policy read" on public.country_finance_policies for select to anon, authenticated
using (checkout_enabled = true or payout_enabled = true or public.is_app_admin() or public.has_admin_permission('payments'));
create policy "Country finance policy insert" on public.country_finance_policies for insert to authenticated
with check (public.is_app_admin() or public.has_admin_permission('payments'));
create policy "Country finance policy update" on public.country_finance_policies for update to authenticated
using (public.is_app_admin() or public.has_admin_permission('payments'))
with check (public.is_app_admin() or public.has_admin_permission('payments'));
create policy "Country finance policy delete" on public.country_finance_policies for delete to authenticated
using (public.is_app_admin() or public.has_admin_permission('payments'));
grant select on public.country_finance_policies to anon, authenticated;
grant insert, update, delete on public.country_finance_policies to authenticated;

insert into public.country_finance_policies
(country_code,currency,checkout_enabled,checkout_card_enabled,checkout_bank_enabled,checkout_local_enabled,payout_enabled,payout_bank_enabled,payout_local_enabled,minimum_withdrawal)
values
('BD','BDT',true,true,true,true,true,true,true,5000),
('IN','INR',true,true,false,false,true,true,false,null),('PK','PKR',true,true,false,false,true,true,false,null),
('LK','LKR',true,true,false,false,true,true,false,null),('NP','NPR',true,true,false,false,true,true,false,null),
('US','USD',true,true,false,false,true,true,false,null),('GB','GBP',true,true,false,false,true,true,false,null),
('CA','CAD',true,true,false,false,true,true,false,null),('AU','AUD',true,true,false,false,true,true,false,null),
('EU','EUR',true,true,false,false,true,true,false,null),('AE','AED',true,true,false,false,true,true,false,null),
('SA','SAR',true,true,false,false,true,true,false,null),('SG','SGD',true,true,false,false,true,true,false,null),
('MY','MYR',true,true,false,false,true,true,false,null),('ID','IDR',true,true,false,false,true,true,false,null),
('NG','NGN',true,true,false,false,true,true,false,null),('ZA','ZAR',true,true,false,false,true,true,false,null),
('BR','BRL',true,true,false,false,true,true,false,null),('JP','JPY',true,true,false,false,true,true,false,null),
('TR','TRY',true,true,false,false,true,true,false,null),
('DE','EUR',true,true,false,false,true,true,false,null),('FR','EUR',true,true,false,false,true,true,false,null),
('ES','EUR',true,true,false,false,true,true,false,null),('IT','EUR',true,true,false,false,true,true,false,null),
('NL','EUR',true,true,false,false,true,true,false,null)
on conflict (country_code) do nothing;

alter table public.product_payout_requests drop constraint if exists product_payout_requests_amount_check;
alter table public.product_payout_requests add constraint product_payout_requests_amount_check check (amount > 0);
alter table public.product_sales_wallets drop constraint if exists product_sales_wallets_currency_check;
alter table public.product_sales_wallets add constraint product_sales_wallets_currency_check check (currency ~ '^[A-Z]{3}$');
create unique index if not exists global_seller_wallets_user_currency_key on public.global_seller_wallets(user_id,currency);
create unique index if not exists global_payout_max_one_per_day
on public.global_payout_requests (user_id,currency,((created_at at time zone 'Asia/Dhaka')::date))
where status not in ('cancelled','failed','rejected');

create or replace function public.submit_product_payout_request(p_amount numeric,p_payout_profile_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_profile public.creator_payout_profiles%rowtype;
  v_policy public.country_finance_policies%rowtype;
  v_request_id uuid;
  v_wallet_id uuid;
  v_balance numeric;
  v_currency text;
  v_is_bank boolean;
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then raise exception 'Two-step verification required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter a valid withdrawal amount'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text || ':' || v_today::text,0));

  select * into v_profile from public.creator_payout_profiles
   where id=p_payout_profile_id and user_id=v_user and verification_status='verified' for share;
  if not found then raise exception 'A verified payout account is required'; end if;
  v_currency:=upper(v_profile.currency);
  select * into v_policy from public.country_finance_policies
   where country_code=upper(v_profile.country_code) and currency=v_currency and payout_enabled=true for share;
  if not found then raise exception 'Withdrawals are not enabled for this country and currency'; end if;
  if v_policy.minimum_withdrawal is null then raise exception 'The minimum withdrawal limit has not been configured by the Admin yet'; end if;
  if p_amount<v_policy.minimum_withdrawal then raise exception 'Minimum withdrawal is % %',v_policy.minimum_withdrawal,v_currency; end if;
  v_is_bank:=lower(trim(v_profile.payout_method)) in ('bank','bank_transfer','bank_account');
  if v_is_bank and not v_policy.payout_bank_enabled then raise exception 'Bank withdrawals are not enabled for this country'; end if;
  if not v_is_bank and not v_policy.payout_local_enabled then raise exception 'Local wallet withdrawals are not enabled for this country'; end if;
  if upper(v_profile.country_code)<>'BD' and not v_is_bank then raise exception 'Outside Bangladesh, withdrawals are available only to a bank account'; end if;

  if exists(select 1 from public.product_payout_requests where user_id=v_user and status<>'cancelled'
    and (requested_at at time zone 'Asia/Dhaka')::date=v_today)
    or exists(select 1 from public.global_payout_requests where user_id=v_user
      and status not in ('cancelled','failed','rejected')
      and (created_at at time zone 'Asia/Dhaka')::date=v_today) then
    raise exception 'Only one product-sales withdrawal request is allowed per day';
  end if;

  if upper(v_profile.country_code)='BD' then
    if v_currency<>'BDT' then raise exception 'Bangladesh withdrawals must use BDT'; end if;
    select available_balance into v_balance from public.product_sales_wallets
      where user_id=v_user and currency=v_currency for update;
    if coalesce(v_balance,0)<p_amount then raise exception 'Insufficient product-sales balance'; end if;
    update public.product_sales_wallets set available_balance=available_balance-p_amount,
      pending_balance=pending_balance+p_amount,updated_at=now() where user_id=v_user and currency=v_currency;
    insert into public.product_payout_requests(user_id,payout_profile_id,amount,currency,payout_currency,country_code)
      values(v_user,p_payout_profile_id,p_amount,v_currency,v_currency,'BD') returning id into v_request_id;
  else
    select id,available_balance into v_wallet_id,v_balance from public.global_seller_wallets
      where user_id=v_user and currency=v_currency for update;
    if not found or coalesce(v_balance,0)<p_amount then raise exception 'Insufficient % product-sales balance',v_currency; end if;
    insert into public.global_payout_requests(user_id,wallet_id,payout_profile_id,amount,currency,status,idempotency_key)
      values(v_user,v_wallet_id,p_payout_profile_id,p_amount,v_currency,'requested',gen_random_uuid()::text)
      returning id into v_request_id;
    update public.global_seller_wallets set available_balance=available_balance-p_amount,
      pending_balance=pending_balance+p_amount,updated_at=now() where id=v_wallet_id;
    insert into public.global_wallet_ledger(wallet_id,user_id,entry_type,amount,currency,reference_type,reference_id,idempotency_key,metadata)
      values(v_wallet_id,v_user,'payout_hold',-p_amount,v_currency,'payout_request',v_request_id::text,
        'payout-hold-'||v_request_id::text,jsonb_build_object('payout_profile_id',p_payout_profile_id));
  end if;
  return v_request_id;
end;
$function$;
revoke all on function public.submit_product_payout_request(numeric,uuid) from public,anon;
grant execute on function public.submit_product_payout_request(numeric,uuid) to authenticated;


-- Let account owners read their own global wallet and payout history; finance admins can review all.
grant select on public.global_seller_wallets, public.global_payout_requests, public.global_wallet_ledger to authenticated;
drop policy if exists "global seller wallets owner and finance read" on public.global_seller_wallets;
create policy "global seller wallets owner and finance read" on public.global_seller_wallets for select to authenticated
using (user_id=auth.uid() or public.is_app_admin() or public.has_admin_permission('finance'));
drop policy if exists "global payout requests owner and finance read" on public.global_payout_requests;
create policy "global payout requests owner and finance read" on public.global_payout_requests for select to authenticated
using (user_id=auth.uid() or public.is_app_admin() or public.has_admin_permission('finance'));
drop policy if exists "global wallet ledger owner and finance read" on public.global_wallet_ledger;
create policy "global wallet ledger owner and finance read" on public.global_wallet_ledger for select to authenticated
using (user_id=auth.uid() or public.is_app_admin() or public.has_admin_permission('finance'));

drop policy if exists "Country finance policy read" on public.country_finance_policies;
drop policy if exists "Country finance policy insert" on public.country_finance_policies;
drop policy if exists "Country finance policy update" on public.country_finance_policies;
drop policy if exists "Country finance policy delete" on public.country_finance_policies;
create policy "Country finance policy read" on public.country_finance_policies for select to anon,authenticated
using (checkout_enabled=true or payout_enabled=true or public.is_app_admin() or public.has_admin_permission('finance') or public.has_admin_permission('payments'));
create policy "Country finance policy insert" on public.country_finance_policies for insert to authenticated
with check (public.is_app_admin() or public.has_admin_permission('finance') or public.has_admin_permission('payments'));
create policy "Country finance policy update" on public.country_finance_policies for update to authenticated
using (public.is_app_admin() or public.has_admin_permission('finance') or public.has_admin_permission('payments'))
with check (public.is_app_admin() or public.has_admin_permission('finance') or public.has_admin_permission('payments'));
create policy "Country finance policy delete" on public.country_finance_policies for delete to authenticated
using (public.is_app_admin() or public.has_admin_permission('finance') or public.has_admin_permission('payments'));
