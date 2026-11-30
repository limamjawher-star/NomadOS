# NomadOS Account Erasure Architecture & Operator Runbook

> **Execution Guardrail:** This document defines the architecture, mandatory controls, and step-by-step operator workflow for full account erasure. **No automatic or live production erasure is implemented in client or Edge code, and no real user accounts may be deleted during development or testing.** All end-to-end validation must use disposable accounts in an isolated staging/local Supabase stack only.

## 1. Architectural Overview

NomadOS intentionally separates **user-initiated deletion requests** from **operator-verified erasure execution**:

1. **Self-service request (live):** Authenticated users request or cancel deletion via `public.account_deletion_requests` (`AccountLifecycle.tsx`).
2. **Operator readiness review (live):** Authorized `owner` or `privacy` operators with MFA (`aal2`) claim requests and attest the 6 mandatory checklist controls in `public.deletion_reviews` via `nomados-operations` -> `public.operations_console`.
3. **Final erasure execution (operator-run, separate privileged procedure):** Performed only after all 6 checklist items are `true`, using a controlled operator session with audited evidence — never exposed to browser clients or automated cron jobs.

## 2. Mandatory 11-Stage Erasure Workflow

### Stage 1 — Identity Verification
- Confirm the requester controls the registered email address and owns the exact target `user_id` (UUID).
- Cross-check `account_deletion_requests.user_id` against `auth.users.id` and `auth.users.email`.
- Never process erasure from an unverified email, third-party claim without legal authority, or ambiguous identifier.

### Stage 2 — Explicit Written Authorization & Request Lock
- Confirm `account_deletion_requests.status = 'reviewing'` and that the operator has claimed the request in `public.deletion_reviews`.
- Confirm the user has not canceled the request.
- Record the ticket/case reference and operator UUID in the operator log.

### Stage 3 — Data Export Opportunity
- Confirm the user was offered a self-service cloud export (`AccountHelp` -> `collectCloudExport`) covering all 13 owner-scoped tables (`profiles`, `trips`, `schengen_stays`, `expenses`, `income_streams`, `financial_goals`, `tax_presence`, `relocation_plans`, `finance_settings`, `vault_documents`, `reminder_settings`, `account_deletion_requests`, `support_tickets`), plus manual download of any private `documents` vault files.
- Remind the user that local browser IndexedDB records are device-local and must be cleared on their own devices if desired.

### Stage 4 — Billing & Refund Reconciliation
- Check `public.billing_subscriptions` for the target `user_id` across both `live` and `sandbox` environments.
- If an active, trialing, or past-due live subscription exists in Paddle:
  - Cancel the subscription in the merchant dashboard (or issue any approved refund) before deleting the local account so recurring charges cannot continue after erasure.
  - Note statutory financial/tax invoice retention requirements: Paddle (Merchant of Record) retains tax/payment transaction records per applicable law; `public.billing_event_receipts` stores only event IDs/fingerprints without user PII.

### Stage 5 — Session & Token Revocation
- Before deleting data, revoke all active refresh sessions and invalidate sessions via the Supabase Auth Admin API (`auth.admin.signOut(userId, 'global')` or banning the user immediately before deletion).
- Note JWT limitation: already-issued short-lived access tokens remain cryptographically valid until expiry (typically <= 1 hour), so deleting/banning the Auth user and removing DB rows/storage objects must proceed immediately after session revocation.

### Stage 6 — Private Storage API Removal (Mandatory Before Auth Deletion)
- **CRITICAL:** Never delete rows directly from `storage.objects` via SQL; always remove objects through the **Supabase Storage API** (`supabase.storage.from(bucket).remove(paths)`) so underlying S3/object-store blobs are actually purged.
- Enumerate all objects under prefix `${userId}/` in **both** private buckets:
  1. `documents` (including `${userId}/vault/*` and any pending/orphaned objects)
  2. `receipts` (any objects under `${userId}/*`)
- Paginate `storage.from(bucket).list(prefix, { limit: 100, offset })` recursively until empty, remove in batches, and re-list to confirm **zero remaining objects** in both buckets.
- Do not proceed to Stage 7/8 until Storage API removal returns 0 remaining objects.

### Stage 7 — Database Record Verification & Cleanup
Verify all tables referencing `auth.users(id)` (`ON DELETE CASCADE`) and check for any non-cascading tables:

| Table | Reference / Cascade | Erasure Behavior |
|---|---|---|
| `public.profiles` | `id -> auth.users(id) on delete cascade` | Deleted automatically on Auth user deletion |
| `public.trips` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.schengen_stays` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.expenses` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.income_streams` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.financial_goals` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.tax_presence` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.relocation_plans` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.finance_settings` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.vault_documents` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically (after Stage 6 Storage API removal) |
| `public.reminder_settings` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.ai_usage_daily` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.support_tickets` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.account_deletion_requests` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.deletion_reviews` | `user_id -> account_deletion_requests(user_id) on delete cascade` | Deleted automatically |
| `public.billing_subscriptions` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically (reconcile Paddle first in Stage 4) |
| `public.sandbox_checkout_intents` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.community_profiles` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.community_events` | `host_id -> auth.users(id) on delete cascade` | Deleted automatically (cascades event RSVPs) |
| `public.community_rsvps` | `user_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.community_reports` | `reporter_id -> auth.users(id) on delete cascade` | Deleted automatically |
| `public.billing_admins` / `public.operations_admins` | `user_id -> auth.users(id) on delete cascade` | Refusal check: never delete an active operator without removing role first |
| `public.operations_audit` | `target uuid` (append-only, no FK, no email/PII) | Retained for compliance/security audit trail (contains only opaque UUID + action + timestamp) |

### Stage 8 — Auth Account Deletion
- Execute `auth.admin.deleteUser(userId)` via the Supabase Auth Admin API (hard delete, not soft delete).
- This atomically removes `auth.users`, `auth.identities`, `auth.sessions`, `auth.refresh_tokens`, `auth.mfa_factors`, and cascades to all 22 user-owned `public.*` tables above.

### Stage 9 — Backup, Log & Retention Limitations (Honest Disclosure)
- Database point-in-time recovery (PITR) / automated Supabase backups roll off automatically according to the project's backup retention window; individual rows are not surgically rewritten inside immutable backup snapshots.
- If a disaster-recovery restore ever rolls back to a snapshot prior to erasure, the operator must re-apply the erasure log against the restored environment.
- Merchant-of-Record tax/accounting records (Paddle) and append-only security audit UUIDs (`operations_audit`) are retained only as required by law and security controls.

### Stage 10 — Audit Evidence Record
- Retain a minimal non-PII completion record in the operator compliance log:
  - Case/ticket ID
  - Target `user_id` (opaque UUID, no email or personal notes)
  - Operator `user_id`
  - UTC timestamps for: checklist completion, billing reconciliation, Storage API purge confirmation (object count = 0), and Auth deletion confirmation.

### Stage 11 — Post-Erasure Verification Checklist
Verify all 4 checks before closing the case:
1. `auth.admin.getUserById(userId)` returns "User not found".
2. Storage API `list('${userId}/vault')` in `documents` and `list('${userId}')` in `receipts` return `0` objects.
3. Read-only SQL count across all 17 user-owned `public.*` tables for `user_id = target` (and `profiles.id = target`) equals `0`.
4. Confirm completion notice is sent to the user via the verified support channel (noting backup roll-off window and local browser cache guidance).

## 3. Disposable-Account Dry-Run Verification Procedure

Before enabling live erasure operations, operators must rehearse Stages 1–11 on a **disposable test account** in an isolated local/staging Supabase instance:
1. Create a disposable confirmed test account (`erasure-fixture@example.test`) in a non-production project.
2. Seed one row in each user-owned table + upload one harmless test PDF to `documents/${userId}/vault/`.
3. Submit a deletion request, claim and complete all 6 checklist items as an MFA-verified `privacy` operator.
4. Execute Stages 5–8 and assert Stage 11 returns `0` across Auth, Storage, and all 17 user tables while leaving unrelated test accounts untouched.
