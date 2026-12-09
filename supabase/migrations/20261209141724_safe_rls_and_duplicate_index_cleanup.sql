-- Safe performance cleanup for Read Easy Buy Easy.
-- Applied to Supabase project hnqwdyrhhqgxcqjmgfoh as migration
-- 20261209141724_safe_rls_and_duplicate_index_cleanup.
-- Preserves all rows, constraints, RLS access logic, and unique indexes.

ALTER POLICY user_content_activity_insert_own
ON public.user_content_activity
WITH CHECK ((SELECT auth.uid()) = user_id);

ALTER POLICY user_content_activity_select_own
ON public.user_content_activity
USING ((SELECT auth.uid()) = user_id);

-- Remove only exact duplicate, non-constraint indexes.
-- The application-named equivalent indexes remain in place.
DROP INDEX IF EXISTS public.idx_books_owner_id_fk;
DROP INDEX IF EXISTS public.idx_commission_entries_purchase_id_fk;
DROP INDEX IF EXISTS public.idx_content_files_content_id_fk;
DROP INDEX IF EXISTS public.idx_content_likes_post_id_fk;
DROP INDEX IF EXISTS public.idx_content_shares_post_id_fk;
DROP INDEX IF EXISTS public.idx_copyright_checks_content_id_fk;
DROP INDEX IF EXISTS public.idx_courses_owner_id_fk;
DROP INDEX IF EXISTS public.creator_pages_user_id_idx;
DROP INDEX IF EXISTS public.idx_creator_pages_user_id_fk;
DROP INDEX IF EXISTS public.idx_digital_products_owner_id_fk;
DROP INDEX IF EXISTS public.idx_payment_transactions_purchase_id_fk;
DROP INDEX IF EXISTS public.idx_payout_methods_user_id_fk;
DROP INDEX IF EXISTS public.idx_videos_owner_id_fk;
DROP INDEX IF EXISTS public.idx_wallet_accounts_user_id_fk;
