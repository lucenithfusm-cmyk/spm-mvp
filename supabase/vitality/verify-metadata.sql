-- Read-only verification, no patient data. Run after install.sql and again after
-- verify-rollback.sql as needed. No identifiers from actual users are returned.

-- Before fixtures: review any custom INSERT trigger body for external effects.
SELECT t.tgname AS trigger_name,
       pg_get_triggerdef(t.oid) AS trigger_definition,
       n.nspname AS function_schema,
       p.proname AS function_name,
       pg_get_functiondef(p.oid) AS function_definition
FROM pg_trigger t
JOIN pg_proc p ON p.oid = t.tgfoid
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE t.tgrelid = 'auth.users'::regclass
  AND NOT t.tgisinternal AND t.tgenabled <> 'D'
  AND (t.tgtype & 4) = 4
ORDER BY t.tgname;

SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS force_rls,
       (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'spm_vitality' AND c.relkind = 'r'
ORDER BY c.relname;

SELECT r.rolname AS role_name,
       has_schema_privilege(r.oid, 'spm_vitality', 'USAGE') AS schema_usage,
       has_table_privilege(r.oid, 'spm_vitality.entitlements', 'SELECT') AS entitlements_read,
       has_table_privilege(r.oid, 'spm_vitality.entitlements', 'INSERT,UPDATE') AS entitlements_write,
       has_table_privilege(r.oid, 'spm_vitality.training_progress', 'SELECT') AS progress_read,
       has_table_privilege(r.oid, 'spm_vitality.training_progress', 'INSERT,UPDATE') AS progress_write,
       has_function_privilege(r.oid, 'public.spm_vitality_training_read(uuid)', 'EXECUTE') AS read_rpc,
       has_function_privilege(r.oid, 'public.spm_vitality_training_write(uuid,uuid,bigint,jsonb)', 'EXECUTE') AS write_rpc
FROM pg_roles r WHERE r.rolname IN ('anon','authenticated','service_role')
ORDER BY r.rolname;

-- Column-level grants can exist independently of a table-level REVOKE.
SELECT table_name, column_name, grantee, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'spm_vitality'
  AND grantee IN ('PUBLIC','anon','authenticated','service_role')
ORDER BY table_name, column_name, grantee, privilege_type;

SELECT p.proname AS function_name, p.prosecdef AS security_definer, p.proconfig AS configuration,
       EXISTS (
         SELECT 1 FROM aclexplode(COALESCE(p.proacl, acldefault('f',p.proowner))) a
         WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
       ) AS public_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('spm_vitality_training_read','spm_vitality_training_write')
ORDER BY p.proname;

-- After ROLLBACK these fixture-only counts must equal their pre-test values
-- (normally all zero). No actual patient identifiers or health records are read.
SELECT
  (SELECT count(*) FROM auth.users
   WHERE email LIKE 'spm-vitality-infra-qa+%@example.invalid') AS synthetic_users_remaining,
  (SELECT count(*) FROM spm_vitality.entitlements
   WHERE source_reference LIKE 'vitality-infra-qa:%') AS synthetic_entitlements_remaining,
  (SELECT count(*) FROM spm_vitality.training_progress p
   JOIN spm_vitality.entitlements e ON e.id = p.entitlement_id
   WHERE e.source_reference LIKE 'vitality-infra-qa:%') AS synthetic_progress_remaining;
