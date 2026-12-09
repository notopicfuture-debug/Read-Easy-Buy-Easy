-- Read Easy Buy Easy: safe FK indexing and hardened privileged RPC search paths.
-- Applied to Supabase project hnqwdyrhhqgxcqjmgfoh as migration
-- 20261209142328_harden_finance_rpc_search_path_and_fk_indexes.
-- No rows, existing policies, or business rules are changed.

CREATE INDEX IF NOT EXISTS admin_access_requests_reviewed_by_idx
  ON public.admin_access_requests (reviewed_by);
CREATE INDEX IF NOT EXISTS creator_payout_profiles_verified_by_idx
  ON public.creator_payout_profiles (verified_by);
CREATE INDEX IF NOT EXISTS global_payout_requests_payout_profile_id_idx
  ON public.global_payout_requests (payout_profile_id);
CREATE INDEX IF NOT EXISTS global_payout_requests_wallet_id_idx
  ON public.global_payout_requests (wallet_id);
CREATE INDEX IF NOT EXISTS global_wallet_ledger_wallet_id_idx
  ON public.global_wallet_ledger (wallet_id);
CREATE INDEX IF NOT EXISTS monetization_applications_payout_profile_id_idx
  ON public.monetization_applications (payout_profile_id);
CREATE INDEX IF NOT EXISTS monetization_applications_reviewed_by_idx
  ON public.monetization_applications (reviewed_by);
CREATE INDEX IF NOT EXISTS product_payout_requests_payout_profile_id_idx
  ON public.product_payout_requests (payout_profile_id);

CREATE OR REPLACE FUNCTION public.admin_review_monetization_application(
  p_application_id uuid, p_approve boolean, p_note text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  UPDATE public.monetization_applications
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      admin_note = p_note, reviewed_by = auth.uid(),
      reviewed_at = now(), updated_at = now()
  WHERE id = p_application_id AND status IN ('pending', 'under_review');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found or already reviewed';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_monetization_application(p_payout_profile_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_connectors integer;
  v_app_id uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF COALESCE((auth.jwt()->>'aal'), 'aal1') <> 'aal2' THEN
    RAISE EXCEPTION 'Two-step verification required';
  END IF;
  SELECT count(*)::integer INTO v_connectors
  FROM public.connections WHERE creator_id = v_user;
  IF v_connectors < 1000 THEN
    RAISE EXCEPTION 'At least 1,000 Connectors are required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.creator_payout_profiles
    WHERE id = p_payout_profile_id AND user_id = v_user
      AND verification_status = 'verified'
  ) THEN RAISE EXCEPTION 'Verified bank details are required'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.contents c
    WHERE c.owner_id = v_user AND c.status = 'published'
      AND NOT EXISTS (
        SELECT 1 FROM public.copyright_checks cc
        WHERE cc.content_id = c.id AND cc.status IN ('clear', 'passed', 'no_match')
      )
  ) THEN
    RAISE EXCEPTION 'All published content must have a completed clear copyright check';
  END IF;
  INSERT INTO public.monetization_applications (
    user_id, connector_count_at_apply, copyright_clear,
    two_factor_verified, payout_profile_id
  ) VALUES (v_user, v_connectors, true, true, p_payout_profile_id)
  RETURNING id INTO v_app_id;
  RETURN v_app_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_product_payout_request(
  p_amount numeric, p_payout_profile_id uuid
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_request_id uuid;
  v_balance numeric;
  v_profile public.creator_payout_profiles%rowtype;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF COALESCE((auth.jwt()->>'aal'), 'aal1') <> 'aal2' THEN
    RAISE EXCEPTION 'Two-step verification required';
  END IF;
  IF p_amount IS NULL OR p_amount < 5000 THEN
    RAISE EXCEPTION 'Minimum withdrawal is 5000 BDT';
  END IF;
  SELECT * INTO v_profile
  FROM public.creator_payout_profiles
  WHERE id = p_payout_profile_id AND user_id = v_user
    AND verification_status = 'verified'
  FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'A verified payout account is required'; END IF;
  IF upper(coalesce(v_profile.country_code, '')) <> 'BD'
     OR upper(coalesce(v_profile.currency, '')) <> 'BDT' THEN
    RAISE EXCEPTION 'Only Bangladesh BDT payouts are enabled at this time';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.product_payout_requests
    WHERE user_id = v_user AND status <> 'cancelled'
      AND (requested_at AT TIME ZONE 'Asia/Dhaka')::date =
          (now() AT TIME ZONE 'Asia/Dhaka')::date
  ) THEN
    RAISE EXCEPTION 'Only one product-sales withdrawal request is allowed per day';
  END IF;
  SELECT available_balance INTO v_balance
  FROM public.product_sales_wallets
  WHERE user_id = v_user AND currency = 'BDT'
  FOR UPDATE;
  IF coalesce(v_balance, 0) < p_amount THEN
    RAISE EXCEPTION 'Insufficient BDT product-sales balance';
  END IF;
  UPDATE public.product_sales_wallets
  SET available_balance = available_balance - p_amount,
      pending_balance = pending_balance + p_amount, updated_at = now()
  WHERE user_id = v_user AND currency = 'BDT';
  INSERT INTO public.product_payout_requests (
    user_id, payout_profile_id, amount, currency, payout_currency, country_code
  ) VALUES (v_user, p_payout_profile_id, p_amount, 'BDT', 'BDT', 'BD')
  RETURNING id INTO v_request_id;
  RETURN v_request_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_review_monetization_application(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_monetization_application(uuid, boolean, text) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_monetization_application(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_monetization_application(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_product_payout_request(numeric, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_product_payout_request(numeric, uuid) TO authenticated;
