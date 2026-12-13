# SPM Vitality · isolated training service

This package provides a separate Vitality entitlement and progress store in the existing SPM Premium project `jogirmziqjlsttbbarcx`. It does not modify Control, the central program, prices, checkout, payment events or purchase delivery. Installing `install.sql` creates no entitlement and grants no patient access.

The private schema is `spm_vitality`. Its tables have RLS enabled and no grants to `PUBLIC`, `anon` or `authenticated`. Only `service_role` can execute the two RPC functions, which use invoker rights. The Edge function resolves the user's identity with `auth.getUser(token)` on every call and derives RPC arguments from that authenticated identity. The write RPC repeats the user, plan, active entitlement and expiration checks and applies compare-and-swap revisions.

The API proxy keeps a separate pair of HttpOnly cookies. It accepts the production canonical origin only and requires the explicit `SPM_VITALITY_ENABLED=true` environment setting. Preview/query parameters cannot enable patient access. The browser's review page uses device-local synthetic data through the identical pure state policy; it never grants a server entitlement.

## Contents and regeneration

Run `node supabase/vitality/build-catalog.cjs` from the repository root after an approved shared-resource change. It resolves all 28 days from the approved `erection-desire` v4 agenda, including the conditional strength slots, and applies the same Vitality checkpoint selector as the UI. The generator extracts the existing assessment, Erección and Lab validation functions without changing them, and writes identical server and public review copies.

The final catalog has **144 assignments**, including conditional strength slots. Vitality removes the separate confidence reviews on days 7, 14, 21 and 28 and integrates their reflection into the day-14/day-28 checkpoints. Confidence practices on days 11 and 25 remain; day 25 is a `worksheet` with confidence content identity. Existing central and Control assignments remain unchanged.

Canonical pure policy: `supabase/functions/spm-vitality-training/training-policy.mjs`. Public identical copy: `premium-v2/vitality/state-policy.mjs`. Both use the same generated schedule and validators. Patient initial answers are `{}`; catalog-generation readiness values are confined to the static content-selection harness and are never copied into a patient plan.

## Verified deployment · 2026-12-13

The owner explicitly authorized the isolated schema, the saving service in SPM Premium, and a permanent review link. The migration `spm_vitality_isolated_training` was applied successfully. Both tables have RLS enabled; `anon` and `authenticated` have no schema, table, column or RPC access. The two RPCs retain invoker rights, an empty search path, and service-only execution.

The Edge deployment of `spm-vitality-training` is ACTIVE at version 2 with the final 144-assignment catalog (function ID `b9adb3a8-26c2-44b1-8c1c-e1052714caab`). Its package SHA-256 is `d926a8fc63c797ad1fd62c30f326d7a170d6e2e9305023adde76f21b8a83f9ec`. Gateway JWT verification is disabled because the handler verifies each bearer token with `auth.getUser` before accessing any data.

`verify-rollback.sql` passed all ten checks against the real database and ended with `ROLLBACK`. It covered absent/revoked/expired entitlement, own-plan access, cross-user denial, stale revisions, malformed state, and actual attempts by the unprivileged roles. Post-run metadata confirmed no synthetic users, entitlements or progress records remained. The Auth/profile triggers were inspected before executing this fixture; they only wrote within the transaction.

`node supabase/vitality/verify-edge.mjs` passed all three checks against deployed version 2: missing identity and an invalid synthetic JWT returned `401 sign_in_required`; GET returned `405 method_not_allowed`. Responses were JSON, private/no-store, nosniff, and did not redirect. These checks use no real patient credentials and do not establish a production patient session.

The permanent review alias is accessible without a share token or cookie:

https://spm-premium-staging-git-feat-spm-vital-debaa6-lucenithfusm-cmyk.vercel.app/premium-v2/vitality/review.html

Its alias-specific protection override does not change production or other deployment protection. Review records remain local to the review device; the production patient proxy stays behind its explicit release flag.

The owner has approved the rest of Vitality with the requested final changes: restored movement photographs on days 18/26 using approved images and a presentation crop; “Iniciar mi práctica” on all ten firmness entries; functional explanations for firmness levels 2/3; and consolidated milestone reviews. The report does not convert ordinal firmness scores into percentages. These changes do not require another generic clinical approval of already reviewed content.

The final gate has **113 checks verified**: 112 passed in the combined execution, and the remaining sleep test passed on a focused rerun after correcting the local `jsdom` dependency link. This is the combined execution plus the resolved rerun, not a claim that all 113 ran successfully in a single invocation. No functional failures remain. The integrated DOM check also passes, including the new entry labels, movement photographs, levels 2/3 in reports, reflection prompts and the 28-day route.

PWA installation assets are published: the review page, manifest, worker and three icons returned 200 with the expected MIME types and no redirect. This does not establish physical installation or audible playback on a phone. Commercial launch remains separate: the production canonical URL currently returns a Vercel 404 for the Vitality proxy, while the preview proxy returns its deliberate JSON gate response. The store still lists Vitality as “Próximamente”; no payment or patient entitlement flow was activated by these corrections.

## Deployment and maintenance sequence

1. Verify tests and generated-source parity.
2. Review and apply `install.sql` only to SPM Premium; no automatic migration is registered.
3. Deploy `spm-vitality-training` with all local imported modules. It accepts only this project URL and validates bearer tokens itself with `getUser`.
4. Verify no-entitlement, revoked-entitlement and cross-user isolation with controlled test identities. Grant any review entitlement explicitly through the trusted service path using a known Auth user ID and unique source reference; this package creates no grant endpoint.
5. Enable the proxy setting only after the production path is approved and verified. Payments remain a separate task.

## State contract

Snapshot: `{productKey:'vitality', scheduleVersion:'spm-20261203-v4', userId, planId, revision, state}`.

Mutations: `{productKey:'vitality', planId, revision, day, op, id?, value?, timeZone?}`. Supported operations: `welcome`, `answers`, `correct`, `daily`, `module`, `resource`, `close`. Reads use `{op:'read'}`. Existing product IDs, claims or client-supplied user IDs never grant access.

Closing a day requires the exact assigned records. Erección day 1 preserves its approved explicit omission record without counting it as a performed practice. The next day opens on the next local calendar date, with Bogotá as default; elapsed days do not skip the 28-day sequence. Previously reported safety flags and module-specific strength readiness remain effective. Missing answers are not fabricated and the entire Elite intake is not a Vitality closing requirement.

The day-one Erección practice is Vitality's initial assessment. No separate `program-checkpoint` activity is assigned or writable on day 1. The saved `daily[1].main` record remains unchanged, including a measured zero, a non-evaluable response, or an explicitly omitted assessment. Independent follow-ups remain on days 14 and 28, with the existing intermediate reminder. Any earlier duplicate day-one checkpoint stays readable in stored history; normalization does not delete it or turn it into a new baseline.

The retired weekly confidence records remain stored. The UI may display valid historical day-7 `answers.semana/progreso`, day-21 `answers.notes`, and day-14/day-28 `reflection`, respecting their original day and content identity. It does not reinterpret weekly progress or the free-text `measure` field as firmness or confidence. New milestone reflections use the existing `reflection` and `continuity` fields; no new questionnaire or table is introduced. Removed daily assignments cannot be newly written, and retained historical records do not satisfy another assignment.
