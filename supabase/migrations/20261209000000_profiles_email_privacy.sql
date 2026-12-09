-- Keep profile email private. Public profile reads must use only the safe profile fields.
REVOKE SELECT ON TABLE public.profiles FROM authenticated;
REVOKE SELECT (email) ON TABLE public.profiles FROM authenticated;
GRANT SELECT (id, display_name, avatar_url, bio, created_at, updated_at)
  ON TABLE public.profiles TO authenticated;
