# Read Easy Buy Easy — Safe Update Boundaries

## Purpose

Keep feature updates isolated so a change to one area does not silently break another. This repository remains a static GitHub Pages site using plain HTML, CSS, and vanilla JavaScript. Do not introduce React, Vite, npm build steps, or a bundler as part of routine feature work.

## Page ownership

| Page / entry point | Owns | Main files |
|---|---|---|
| Home | Discovery, feed, upload entry, content reader, Shorts entry, search | `index.html`, `assets/css/home-*.css`, `assets/js/home-*.js`, `assets/js/upload-system.js`, `assets/js/feed-*.js` |
| Profile | Account, saved items, watch history, profile settings | `profile.html`, `assets/css/profile-base.css`, `assets/js/profile-*.js` |
| Creator | Creator page setup and creator dashboard | `creator.html`, `assets/css/creator-base.css`, `assets/js/creator-*.js` |
| Admin | Administrative tools and role-gated operations | `admin.html`, `assets/css/admin-base.css`, `assets/js/admin-main.js` |
| Products | Product catalogue and product-page behavior | `products.html`, `assets/css/products-base.css`, `assets/js/products-main.js` |
| Public User | Public creator/user profile | `user.html`, `assets/css/user-base.css`, `assets/js/user-profile.js` |
| Privacy | Static policy content | `privacy-policy.html`, `assets/css/privacy-base.css` |

## Home feature boundaries

- `home-content-reader.js`: local/demo content cards, detail view, book reader and speech controls.
- `upload-system.js`: upload choices, per-content forms, validation, previews, and upload UI state. It must not own payment processing or direct database publishing.
- `feed-social.js`: Home social-feed bootstrap, authentication state bridge, and public event wiring.
- `feed/publishing.js`: authenticated publishing, storage uploads, rollback, and owner deletion.
- `feed/post-renderer.js`: remote post card rendering and card-level social actions.
- `feed/remote-feed.js`: remote feed query, ordering, filtering, and refresh.
- `feed/shorts.js`: Shorts viewer and Shorts-specific interactions.
- `home-browse-navigation.js`: Home category/navigation state and the legacy local-feed bridge.
- `global-search.js`: global search UI and search queries.
- `checkout.js`: buyer checkout initiation only; payment validation and secrets remain server-side.
- `activity-tracking.js`: viewing/activity events.
- `shared/feed-state.js`: the one shared social-user state for ES modules.
- `shared/supabase.js`: the one Supabase browser client. Browser code may use only the public publishable/anon key.

## Cross-module contracts

1. The first three Home classic scripts remain in this order: `home-content-reader.js`, `upload-system.js`, `home-browse-navigation.js`. They currently share a classic-script lexical scope. Do not move one to `type="module"`, reorder them, or introduce colliding top-level `const`/`let` declarations without a deliberate migration.
2. ES modules communicate through explicit imports/exports or the existing `window.reb…` bridge and `reb:…` custom events. Prefer these contracts over reaching into another module's private variables.
3. Upload UI calls the publishing bridge. Storage/publishing rules belong in `feed/publishing.js`, not in page markup or payment code.
4. The remote feed and Shorts viewer share `shared/feed-state.js`; do not create separate competing auth-user state variables.
5. All pages use the same `shared/supabase.js` client. A feature module may import that client but must not create another Supabase client.
6. Database schema, RLS, Storage policies, Edge Functions, and scheduled jobs are backend-owned. A frontend-only refactor must not edit migrations or production data.

## CSS ownership and cascade

- Home base: `home-base.css`.
- Home feed layout: `home-feed-layout.css`, `home-feed-clean-layout.css`. The separate `home-discovery.css` was removed because the active clean-layout rule hides its only target and the base stylesheet already owns that component's base styles.
- Header, navigation, scroll, upload states, viewport and mobile behavior each have their own existing stylesheet.
- The page-specific density overrides were extracted into `home-page-overrides.css`; Home stylesheets are now linked from the document head in their original cascade order.
- Profile/Creator/Admin/Products/Public User share `assets/css/shared/viewport.css`.
- All pages use `assets/js/shared/theme-toggle.js`. Home category-rail navigation is handled separately by `assets/js/feed-interactions.js`, keeping theme state independent from Home navigation.

### CSS cleanup candidates — do not delete by filename alone

Some Home stylesheets currently overlap in selectors or intentionally override one another (notably discovery visibility, feed card layout, header geometry, and mobile navigation). They are not byte-for-byte duplicates and may encode the currently selected design. Consolidate them only after comparing computed behavior at mobile and desktop widths and running the browser suite. Keep one authoritative owner per selector group after that pass.

## Shared services and backend ownership

- Supabase Auth, Postgres, Storage, Realtime and RLS remain the backend source of truth.
- Payment checkout, gateway callbacks, commissions, payout eligibility and secrets remain server-side Edge Function responsibilities.
- Never place a service-role key, gateway secret, or signing secret in browser files.
- Do not edit migration history to make it resemble the current migration folder. Reconcile applied database versions against the actual schema before any migration cleanup.
- Do not delete or rename a database table, column, bucket, policy, function, or migration as part of a frontend refactor.

## Safe update workflow

For every feature update:

1. Create a feature branch from the latest `main`.
2. Record the exact page, module, CSS and backend objects the change is allowed to touch.
3. Read the owning module and all imports, event listeners, DOM IDs, selectors and tests that depend on it.
4. Change only the owning module and its explicit contracts. Avoid unrelated formatting or visual changes.
5. Run syntax checks and the mobile + desktop Playwright suite.
6. Compare the branch diff against `main`; investigate unexpected files, database changes, or unrelated UI changes.
7. Open a pull request and merge only after the test run is green and the diff is reviewed.

## Duplicate / unused file deletion gate

A file is removable only when all of the following are true:

- It is not referenced by any HTML entry point, CSS `@import`, JS import, dynamic import, test, workflow, documentation instruction, or runtime path.
- Its behavior is either byte-identical to another implementation or has been deliberately migrated to a named owner.
- No page-specific behavior is lost (for example, Home theme toggle also handles category navigation).
- The replacement is loaded in the correct order and all mobile/desktop browser tests pass.
- The deletion is isolated in its own reviewable commit.

A similarly named file is not proof of duplication. `assets/js/saved-content.js` owns saved items/watch history; `assets/js/shared/supabase.js` is the shared client initializer. They are different responsibilities. The former legacy name `supabase-client.js` was renamed because it did not initialize the client, and its unused TUS import was removed.

## Current refactor checkpoint

- Created branch: `refactor/modular-architecture`.
- Extracted the single inline Home density style block into `assets/css/home-page-overrides.css` without changing its CSS declarations.
- Moved the remaining Home stylesheet links into `<head>` while preserving their existing cascade order.
- No JavaScript behavior, database schema, migrations, Storage buckets, RLS policies, Edge Functions, or user data were changed.
- Remaining work: consolidate overlapping Home CSS after visual regression checks; review repeated theme-toggle implementation; review CSS candidates and remove only confirmed dead/duplicate code; rerun browser tests on this branch.
