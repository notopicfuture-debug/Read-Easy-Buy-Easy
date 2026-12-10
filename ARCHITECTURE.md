# Read Easy Buy Easy — Frontend Architecture

## Runtime constraints
- Static GitHub Pages deployment.
- Plain HTML, CSS, and vanilla JavaScript; no React, Vite, npm build, or bundler.
- Supabase browser access uses the public publishable/anon key only. Never put a service-role key in client files.
- HTML pages load CSS and JavaScript from `assets/`; keep the pages as thin entry points.

## Shared modules
- `assets/js/shared/supabase.js`: the single browser Supabase client used by all pages.
- `assets/js/shared/theme-toggle.js`: shared light/dark theme control used by Profile, Creator, and Public User pages.
- `assets/css/shared/viewport.css`: shared full-viewport layout rules used by Profile, Creator, Admin, Products, and Public User pages.

## Page entry points and owned assets

### Home — `index.html`
- Styles: `assets/css/home-*.css` (with the inactive `home-discovery.css` override removed)
- `assets/js/home-content-reader.js`: demo content seed, shared content-card/detail rendering, and book reader/speech controls.
- `assets/js/upload-system.js`: upload category selection, per-type forms, file validation, pricing/ads rules, local file persistence, and publishing form orchestration.
- `assets/js/home-browse-navigation.js`: Book/Course/Product/Video/Shorts category and search controls, local feed rendering, main navigation, scroll/swipe and history behavior.
- These three files are classic scripts loaded in this exact order. They intentionally share the existing global lexical scope; preserve order and do not add duplicate top-level `const`/`let` names. The upload module calls feed functions at interaction time, after the browse module has initialized.
- `assets/js/feed-social.js`: Home social-feed entry point; wires auth, publishing, feed loading, and Shorts modules.
- `assets/js/shared/feed-state.js`: single live social-user state shared by Home feed modules.
- `assets/js/feed/publishing.js`: content publishing, storage uploads, rollback, and owner deletion.
- `assets/js/feed/post-renderer.js`: remote content card rendering and Like/Comment/Share/Connect actions.
- `assets/js/feed/shorts.js`: Shorts viewer, video observation, and Shorts social actions.
- `assets/js/feed/remote-feed.js`: remote feed loading, filtering, prioritization, and refresh orchestration.
- Classic Home scripts expose narrow bridges (`rebGetHomeFeedState`, `rebShowDetails`, `rebOpenUpload`) rather than relying on inaccessible lexical globals.
- `assets/js/saved-content.js`: saved items and watch-history integration; imports the shared Supabase client.
- `assets/js/auth.js`: sign-in/session UI.
- `assets/js/global-search.js`: global search.
- `assets/js/activity-tracking.js`: viewing/activity tracking.
- `assets/js/checkout.js`: checkout UI.
- `assets/js/shared/theme-toggle.js`: shared theme control; Home category-rail navigation is owned by `assets/js/feed-interactions.js`.
- `assets/js/feed-interactions.js`: Home shortcut/navigation interactions.

### Profile — `profile.html`
- `assets/css/profile-base.css`
- `assets/js/profile-page-init.js`
- `assets/js/profile-data.js` (shared Supabase client)

### Creator Page — `creator.html`
- `assets/css/creator-base.css`
- `assets/js/creator-page-init.js`
- `assets/js/creator-dashboard.js` (shared Supabase client)

### Admin — `admin.html`
- `assets/css/admin-base.css`
- `assets/js/admin-main.js` (shared Supabase client)

### Products — `products.html`
- `assets/css/products-base.css`
- `assets/js/products-main.js`

### Public User Profile — `user.html`
- `assets/css/user-base.css`
- `assets/js/user-profile.js` (shared Supabase client)

### Privacy Policy — `privacy-policy.html`
- `assets/css/privacy-base.css`

## Change-isolation rules
1. Put a feature's behavior in its owning JS module and its styles in its owning CSS file.
2. Keep shared behavior in `assets/js/shared/` or `assets/css/shared/`; do not duplicate shared implementations.
3. Avoid global selectors in feature styles where a component-scoped selector is possible.
4. Do not introduce inline `<style>` or `<script>` blocks in HTML pages.
5. Preserve the existing script type and load order when changing page entry points.
6. Do not remove a function, selector, file, demo fixture, database object, or feature until repository-wide references and tests show it is unused.
7. Keep upload categories independent at the UI/form level while using the existing shared publishing and storage contracts.

## Refactor status
- Completed: extracted inline CSS/JS from all seven HTML pages into separate asset files.
- Completed: consolidated duplicate viewport CSS and duplicate theme-toggle scripts.
- Completed: consolidated Supabase client initialization into one shared module.
- Completed: split the Home remote social-feed module into publishing, post rendering/social actions, Shorts, and remote-feed loading modules with shared auth state and explicit classic-script bridges.
- Remaining: review feature-level state ownership and keep the full mobile/desktop browser suite green after the module split.
- Browser-test follow-up: the upload-form test now checks whether Additional Details is already expanded before clicking it again, because the disclosure state persists when switching between upload types.
- No database migrations or data were changed by this frontend refactor.

- Browser-test validation: mobile and desktop Playwright smoke tests passed on the prior test-fix commit; rerun on the current branch head before merge.


## Safe feature updates
See [docs/UPDATE_BOUNDARIES.md](docs/UPDATE_BOUNDARIES.md) for the feature ownership map, module contracts, CSS ownership, safe update workflow, and the deletion gate for duplicate/unused files.

Home's former inline density stylesheet has been extracted to `assets/css/home-page-overrides.css`; Home stylesheet links are grouped in `<head>` in their original cascade order.
