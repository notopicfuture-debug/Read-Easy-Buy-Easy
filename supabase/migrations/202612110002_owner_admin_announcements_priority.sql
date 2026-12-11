-- Unified Owner dashboard, admin content priority, and in-app announcements.
ALTER TABLE public.content_posts
  ADD COLUMN IF NOT EXISTS admin_priority boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION private.set_content_post_admin_priority()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.admin_priority := NEW.user_id = 'df3f5587-3db3-4496-b590-b497a7d92935'::uuid;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS content_posts_set_admin_priority ON public.content_posts;
CREATE TRIGGER content_posts_set_admin_priority
BEFORE INSERT OR UPDATE OF user_id, admin_priority
ON public.content_posts
FOR EACH ROW
EXECUTE FUNCTION private.set_content_post_admin_priority();

UPDATE public.content_posts
SET admin_priority = (user_id = 'df3f5587-3db3-4496-b590-b497a7d92935'::uuid)
WHERE admin_priority IS DISTINCT FROM (user_id = 'df3f5587-3db3-4496-b590-b497a7d92935'::uuid);

CREATE INDEX IF NOT EXISTS content_posts_admin_priority_feed_idx
ON public.content_posts (admin_priority DESC, created_at DESC)
WHERE is_published = true;

ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_notification_type_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_notification_type_check
  CHECK (notification_type = ANY (ARRAY[
    'new_content'::text,
    'new_comment'::text,
    'new_like'::text,
    'new_connection'::text,
    'admin_announcement'::text
  ]));

CREATE OR REPLACE FUNCTION private.admin_broadcast_announcement(
  p_title text,
  p_message text,
  p_post_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_message text := btrim(coalesce(p_message, ''));
  v_recipient_count integer := 0;
BEGIN
  IF v_uid IS DISTINCT FROM 'df3f5587-3db3-4496-b590-b497a7d92935'::uuid THEN
    RAISE EXCEPTION 'Only the verified Owner can send platform announcements'
      USING ERRCODE = '42501';
  END IF;
  IF char_length(v_title) < 1 OR char_length(v_title) > 120 THEN
    RAISE EXCEPTION 'Announcement title must be between 1 and 120 characters';
  END IF;
  IF char_length(v_message) < 1 OR char_length(v_message) > 2000 THEN
    RAISE EXCEPTION 'Announcement message must be between 1 and 2000 characters';
  END IF;
  IF p_post_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.content_posts post
    WHERE post.id = p_post_id
      AND post.user_id = v_uid
      AND post.is_published = true
  ) THEN
    RAISE EXCEPTION 'The linked post must be a published post owned by the Owner';
  END IF;
  INSERT INTO public.notifications (
    recipient_id, actor_id, post_id, notification_type, message, title, payload
  )
  SELECT recipient.id, v_uid, p_post_id, 'admin_announcement', v_message, v_title,
         jsonb_build_object('announcement', true, 'post_id', p_post_id)
  FROM auth.users AS recipient
  WHERE recipient.id <> v_uid;
  GET DIAGNOSTICS v_recipient_count = ROW_COUNT;
  RETURN v_recipient_count;
END;
$function$;

REVOKE ALL ON FUNCTION private.admin_broadcast_announcement(text, text, uuid) FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.admin_broadcast_announcement(text, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_broadcast_announcement(
  p_title text, p_message text, p_post_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE sql
SET search_path = ''
AS $function$
  SELECT private.admin_broadcast_announcement(p_title, p_message, p_post_id);
$function$;

REVOKE ALL ON FUNCTION public.admin_broadcast_announcement(text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_broadcast_announcement(text, text, uuid) TO authenticated;
