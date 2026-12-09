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

## Additional hardening migration

A second migration was applied and committed with the matching version:

- `20261209142328_harden_finance_rpc_search_path_and_fk_indexes.sql`

It adds indexes to the eight previously unindexed foreign-key columns and sets the three finance/monetization SECURITY DEFINER RPCs to an empty search_path with fully qualified object references. The functions remain callable only by authenticated users, with their existing Admin, ownership, 2FA, payout threshold, and daily-limit checks preserved.

Post-apply verification confirmed all eight indexes exist and all three functions have `search_path=""`. Supabase still reports the SECURITY DEFINER lint because these RPCs are intentionally callable by authenticated users; this is not a blanket permission grant.
 
## Final foreign-key audit

A further migration was applied and committed with matching version:

- `20261209142442_index_remaining_public_foreign_keys.sql`

A catalog-level post-check now reports **0 unindexed public foreign keys**. This completes the foreign-key index remediation found during this audit.
