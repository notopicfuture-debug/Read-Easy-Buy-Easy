# Supabase migration sync status

Project: `hnqwdyrhhqgxcqjmgfoh`
Repository: `notopicfuture-debug/Read-Easy-Buy-Easy`
Checked: 2026-12-09

## Applied migration

The following migration was applied to the linked Supabase project and committed to this repository with the same version:

- `20261209141724_safe_rls_and_duplicate_index_cleanup.sql`

## Legacy migration files requiring reconciliation

At the time of the check, Supabase reported 33 applied migration versions before the cleanup above (34 afterward). The repository previously contained seven migration files whose 12-digit filename prefixes did not match the 14-digit versions in the remote migration history. Two of those files also shared the same prefix `202612060002`.

These legacy files have intentionally **not** been replayed, renamed, deleted, or marked as applied. Their SQL may overlap with changes already present in the live database. Reconcile each file against the remote migration history and schema before changing its version or applying it.

## Safety rule

Do not run all legacy SQL files against the live project as a batch. Do not reset the project or alter migration history to force a match. Create future migrations with unique timestamp versions and commit the exact SQL that was applied to Supabase.

## Remaining dashboard action

Supabase's Auth advisor reported leaked-password protection is disabled. This is an Auth dashboard configuration, not a database migration; enable it in the project's Auth password/security settings after reviewing the desired password policy.
