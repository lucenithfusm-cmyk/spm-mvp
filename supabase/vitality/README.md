# SPM Vitality · isolated training service

This package prepares a separate Vitality entitlement and progress store in the existing SPM Premium project `jogirmziqjlsttbbarcx`. It does not modify Control, the central program, prices, checkout, payment events or purchase delivery. Installing `install.sql` creates no entitlement and grants no patient access.

The private schema is `spm_vitality`. Its tables have RLS enabled and no grants to `PUBLIC`, `anon` or `authenticated`. Only `service_role` can execute the two RPC functions, which use invoker rights. The Edge function resolves the user's identity with `auth.getUser(token)` on every call and derives RPC arguments from that authenticated identity. The write RPC repeats the user, plan, active entitlement and expiration checks and applies compare-and-swap revisions.

The API proxy keeps a separate pair of HttpOnly cookies. It accepts the production canonical origin only and requires the explicit `SPM_VITALITY_ENABLED=true` environment setting. Preview/query parameters cannot enable patient access. The browser's review page uses device-local synthetic data through the identical pure state policy; it never grants a server entitlement.

## Contents and regeneration

Run `node supabase/vitality/build-catalog.cjs` from the repository root after an approved shared-resource change. It resolves all 28 days from the approved `erection-desire` v4 agenda, including the conditional strength slots. The generator extracts the existing assessment, Erección and Lab validation functions without changing them, and writes identical server and public review copies.

Canonical pure policy: `supabase/functions/spm-vitality-training/training-policy.mjs`. Public identical copy: `premium-v2/vitality/state-policy.mjs`. Both use the same generated schedule and validators. Patient initial answers are `{}`; catalog-generation readiness values are confined to the static content-selection harness and are never copied into a patient plan.

## Deployment sequence

1. Verify tests and generated-source parity.
2. Review and apply `install.sql` only to SPM Premium; no automatic migration is registered.
3. Deploy `spm-vitality-training` with all local imported modules. It accepts only this project URL and validates bearer tokens itself with `getUser`.
4. Verify no-entitlement, revoked-entitlement and cross-user isolation with controlled test identities. Grant any review entitlement explicitly through the trusted service path using a known Auth user ID and unique source reference; this package creates no grant endpoint.
5. Enable the proxy setting only after the production path is approved and verified. Payments remain a separate task.

## State contract

Snapshot: `{productKey:'vitality', scheduleVersion:'spm-20261203-v4', userId, planId, revision, state}`.

Mutations: `{productKey:'vitality', planId, revision, day, op, id?, value?, timeZone?}`. Supported operations: `welcome`, `answers`, `correct`, `daily`, `module`, `resource`, `close`. Reads use `{op:'read'}`. Existing product IDs, claims or client-supplied user IDs never grant access.

Closing a day requires the exact assigned records. Erección day 1 preserves its approved explicit omission record without counting it as a performed practice. The next day opens on the next local calendar date, with Bogotá as default; elapsed days do not skip the 28-day sequence. Previously reported safety flags and module-specific strength readiness remain effective. Missing answers are not fabricated and the entire Elite intake is not a Vitality closing requirement.
