# Read Easy Buy Easy — Phase 1 setup

## Website structure

The existing website uses the root-level HTML pages and is deployed directly to GitHub Pages:
- `index.html` — main homepage and content feed
- `profile.html` — user profile
- `creator.html` — creator page/dashboard
- `products.html` — products
- `privacy-policy.html` — privacy policy

The frontend is plain HTML, CSS and vanilla JavaScript. Supabase JS is loaded from jsDelivr. The homepage navigation opens the existing Profile page and the creator upload flow; there is no separate frontend build step.

Main website:
`https://notopicfuture-debug.github.io/Read-Easy-Buy-Easy/`

## Supabase Auth redirect allow-list

In Supabase Dashboard → Authentication → URL Configuration, keep the existing Site URL and existing redirect URLs. Include:
- `https://notopicfuture-debug.github.io/Read-Easy-Buy-Easy/`
- `https://notopicfuture-debug.github.io/Read-Easy-Buy-Easy/index.html`
- Your local test URL, if used (for example `http://localhost:5500/**`).

Do not replace the existing callback URL:
`https://hnqwdyrhhqgxcqjmgfoh.supabase.co/auth/v1/callback`

Under Authentication → Providers:
- Confirm Email provider is enabled.
- Confirm Google provider is enabled and its Google Client ID/Secret are configured.
- Keep the Supabase OAuth callback URL configured in Google Cloud; do not replace it.

Under Authentication → Settings / Security:
- Enable leaked-password protection.
- Keep email confirmation enabled if you want new email accounts to verify ownership.

## Deploy to GitHub Pages

The workflow `.github/workflows/deploy-pages.yml` copies the repository's tracked website files into the Pages artifact and deploys them. It does not require a frontend package installation or build command.

One-time GitHub setting:
1. Open the repository on GitHub.
2. Go to Settings → Pages.
3. Under Build and deployment → Source, select **GitHub Actions**.
4. Save the setting.

After that, pushes to `main` run the deployment workflow automatically. You can also start it from Actions → Deploy complete website to GitHub Pages → Run workflow.

## Database migrations

The additive migration is stored at:
`supabase/migrations/202612060001_phase1_additive_schema.sql`

It has already been executed in the connected Supabase project. It creates marketplace tables, RLS policies, app settings, a popularity feed RPC, and two storage buckets. It does not drop or rename existing tables or the `creator-media` bucket.

The modular migration is stored at:
`supabase/migrations/202612060002_phase1_modular_finance_security_and_language.sql`

It has also already been executed and recorded in Supabase migration history. Do not paste or run these migrations again.

New buckets:
- `public-thumbnails` — public images, owner-folder uploads
- `paid-content` — private files, owner and paid-buyer access policies

Existing `creator-media` remains unchanged.

## Make the first administrator

The `app_admins` table is deliberately not self-service. After confirming your own account UUID in Supabase Authentication → Users, run this statement in the Supabase SQL Editor, replacing the placeholder:

```sql
insert into public.app_admins (user_id)
values ('YOUR_AUTH_USER_UUID')
on conflict (user_id) do nothing;
```

Never expose the Supabase service_role key in browser code, GitHub files, or client-side configuration. Use it only in trusted server-side functions/secrets.

## Phase 1 boundaries

- Existing auth, profile and creator pages remain the active website.
- Paid purchases, signed download URLs, ledger writes, ban enforcement and moderation actions must be performed by trusted Edge Functions/server code. Client-side code must never mark an order paid or write wallet credits.
- Do not migrate existing legacy content rows into `contents` until a separate, reviewed data-mapping step is prepared.

## Phase 1 modular foundation

New module tables:
- Payments: `payment_transactions`, `payment_webhook_events`, `refunds`
- Commission: `commission_entries`
- Wallet: `wallet_accounts`, `payout_methods`
- Copyright/moderation: `copyright_checks`, `moderation_actions`
- Language services: `translation_jobs`, `dubbing_jobs`

The existing `wallet_ledger` remains the accounting source of truth. `app_settings` remains the single source for commission, ad-share, connector threshold and minimum withdrawal settings. Payment, webhook, refund, ledger and moderation writes must be performed by trusted Edge Functions only. Payout methods store provider references only; never store raw bank/card numbers.

Security hardening completed:
- `public_profiles` is a SECURITY INVOKER view.
- Public profile lookup exposes only id, display_name, avatar_url, bio and timestamps; profile email is not granted to anon.
- `is_app_admin()` is SECURITY INVOKER; anon execution is revoked.
- All 41 public tables were verified with RLS enabled.

## Test authentication

After GitHub Pages deploy:
1. Open the homepage and tap Sign in.
2. Test Google sign-in; it should return to the homepage.
3. Sign out, then create an email/password account.
4. If email confirmation is enabled, confirm the email, return to the site and sign in.
5. Confirm Profile/Creator and saved-history features use the same signed-in Supabase user.

No SQL needs to be pasted again for the migrations listed above.
