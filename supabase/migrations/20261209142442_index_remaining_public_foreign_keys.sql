-- Cover the remaining four public foreign-key columns identified by catalog audit.
CREATE INDEX IF NOT EXISTS monetization_applications_user_id_idx
  ON public.monetization_applications (user_id);
CREATE INDEX IF NOT EXISTS product_payout_requests_user_id_idx
  ON public.product_payout_requests (user_id);
CREATE INDEX IF NOT EXISTS admin_access_requests_requester_id_idx
  ON public.admin_access_requests (requester_id);
CREATE INDEX IF NOT EXISTS prices_legacy_post_id_idx
  ON public.prices (legacy_post_id);
