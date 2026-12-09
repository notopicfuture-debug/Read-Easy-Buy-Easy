-- Read Easy Buy Easy: additive privacy, scheduled publishing and location metadata.
-- Run once in Supabase SQL Editor. Safe to re-run; existing rows and content are preserved.

begin;

alter table public.content_posts
  add column if not exists visibility text not null default 'public',
  add column if not exists scheduled_publish_at timestamptz,
  add column if not exists location_name text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.content_posts'::regclass
      and conname='content_posts_visibility_check'
  ) then
    alter table public.content_posts
      add constraint content_posts_visibility_check
      check (visibility in ('public','private'));
  end if;
end $$;

create index if not exists content_posts_scheduled_publish_idx
  on public.content_posts (scheduled_publish_at)
  where is_published=false and visibility='public' and scheduled_publish_at is not null;

create or replace function public.publish_due_content_posts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  due_post_ids uuid[];
  published_count integer := 0;
begin
  with due as (
    update public.content_posts cp
       set is_published=true
     where cp.is_published=false
       and cp.visibility='public'
       and cp.scheduled_publish_at is not null
       and cp.scheduled_publish_at <= now()
     returning cp.id
  )
  select coalesce(array_agg(id), array[]::uuid[])
    into due_post_ids
    from due;

  if coalesce(array_length(due_post_ids,1),0)=0 then
    return 0;
  end if;

  update public.contents c
     set status='published',
         published_at=coalesce(c.published_at,now()),
         updated_at=now()
   where c.legacy_post_id = any(due_post_ids)
     and c.status='draft';

  update public.course_lessons cl
     set is_preview=true
    from public.courses co
    join public.contents c on c.id=co.content_id
   where cl.course_id=co.id
     and c.legacy_post_id = any(due_post_ids)
     and cl.is_preview=false;

  published_count := coalesce(array_length(due_post_ids,1),0);
  return published_count;
end;
$$;

revoke all on function public.publish_due_content_posts() from public, anon, authenticated;
grant execute on function public.publish_due_content_posts() to service_role;

-- Supabase scheduled publishing: run the safe publisher once per minute.
create extension if not exists pg_cron with schema pg_catalog;

do $$
declare existing_job_id bigint;
begin
  select jobid into existing_job_id
    from cron.job
   where jobname='reb-publish-scheduled-content'
   limit 1;
  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;
  perform cron.schedule(
    'reb-publish-scheduled-content',
    '* * * * *',
    'select public.publish_due_content_posts();'
  );
end $$;

commit;
