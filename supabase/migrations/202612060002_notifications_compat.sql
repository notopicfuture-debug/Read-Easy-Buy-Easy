-- Compatibility extension: keep the existing notifications table as the canonical table.
-- This migration is additive and preserves all existing notification rows and policies.
begin;
alter table public.notifications
  add column if not exists title text not null default '',
  add column if not exists content_id uuid references public.contents(id) on delete cascade,
  add column if not exists payload jsonb not null default '{}'::jsonb;

create index if not exists notifications_content_created_idx
  on public.notifications(content_id, created_at desc)
  where content_id is not null;

-- Existing notifications RLS policies already restrict reads/updates to recipient_id.
-- Inserts for system/payment/moderation notifications must be performed server-side.
commit;