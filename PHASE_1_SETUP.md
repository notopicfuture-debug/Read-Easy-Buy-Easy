# Read Easy Buy Easy — Phase 1 setup

## What changed

This is a gradual migration. The existing root-level HTML pages are intentionally unchanged:
- `index.html`
- `profile.html`
- `creator.html`
- `products.html`
- `privacy-policy.html`

The new React + Vite application lives in `react-app/`. Its production build is written to `react-app/dist/` and is opened from the main website's Profile and Upload navigation:

`https://notopicfuture-debug.github.io/Read-Easy-Buy-Easy/react-app/dist/`

The root website remains the main entry point. Its Home, Book, Course and Digital Product feed stays on the homepage; the Profile and Upload navigation items open the new React Profile and Creator Dashboard inside the same domain. This is one website with connected internal pages, not a second domain or a second independent website.

## Local setup

Requirements: Node.js 20.19+ or 22.12+ and npm.

1. Clone the repository and open its root folder.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env.local`.
4. Set the existing Supabase Project URL and the existing publishable key in `.env.local`:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   VITE_APP_NAME=Read Easy Buy Easy
   ```

5. Start the React app:

   ```bash
   npm run dev
   ```

6. Open the local URL printed by Vite (normally `http://localhost:5173/`).

## Supabase Auth redirect allow-list

Keep the existing Site URL and existing redirect URLs. Add these additional URLs under Supabase Dashboard → Authentication → URL Configuration → Redirect URLs:

- `http://localhost:5173/**`
- `https://notopicfuture-debug.github.io/Read-Easy-Buy-Easy/react-app/dist/**`

Do not replace the existing callback URL:
`https://hnqwdyrhhqgxcqjmgfoh.supabase.co/auth/v1/callback`

Keep Google enabled under Authentication → Providers → Google. The Google OAuth callback remains the Supabase callback above.

## Deploy the complete website to GitHub Pages

The workflow `.github/workflows/deploy-pages.yml` builds React, stages the repository's tracked website files, adds the React build under `react-app/dist/`, and deploys the combined site. This keeps the existing root-level HTML pages in the deployment.

One-time GitHub setting:
1. Open the repository on GitHub.
2. Go to Settings → Pages.
3. Under Build and deployment → Source, select **GitHub Actions**.
4. Save the setting.

After that, pushes to `main` run the deployment workflow automatically. You can also start it from Actions → Deploy complete website to GitHub Pages → Run workflow.

Main website (all features use this same domain): `https://notopicfuture-debug.github.io/Read-Easy-Buy-Easy/`

Internal Profile / Creator Dashboard page: `https://notopicfuture-debug.github.io/Read-Easy-Buy-Easy/react-app/dist/`

Do not replace or delete the root-level HTML pages. The deployment workflow includes the tracked legacy files and the newly built React app in the same Pages artifact.

## Database migration

The additive migration is stored at:

`supabase/migrations/202612060001_phase1_additive_schema.sql`

It has already been executed in the connected Supabase project. It creates new marketplace tables, RLS policies, app settings, a popularity feed RPC, and two new storage buckets. It does not drop or rename the existing tables or the `creator-media` bucket.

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

Never expose the Supabase service_role key in React, Vite environment variables, GitHub files, or browser code. Use it only in trusted server-side functions/secrets.

## Important Phase 1 boundaries

- Existing legacy auth/profile/creator pages remain the active website.
- The new React app is a separate foundation and Google sign-in test screen.
- Paid purchases, signed download URLs, ledger writes, ban enforcement, and moderation actions must be performed by trusted Edge Functions/server code in later phases. Client-side code must never mark an order paid or write wallet credits.
- Do not migrate existing legacy content rows into `contents` until a separate, reviewed data-mapping step is prepared.
