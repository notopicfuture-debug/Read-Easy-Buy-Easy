-- Phase 3: support public creator video and Shorts uploads.
-- Safe to run more than once; existing content rows and storage objects are preserved.
alter table public.content_posts
  add column if not exists video_url text,
  add column if not exists video_path text,
  add column if not exists video_mime_type text,
  add column if not exists video_size_bytes bigint,
  add column if not exists video_duration_seconds numeric;

update storage.buckets
set file_size_limit = 104857600,
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'video/x-m4v',
      'video/ogg'
    ]
where id = 'creator-media';
