-- SPM Vitality infrastructure verification. Run only in SPM Premium, after install.sql.
-- Inspect enabled auth.users INSERT triggers first: they must not perform an
-- external side effect. This fixture writes synthetic rows inside one transaction
-- and finishes with ROLLBACK. Never change its final ROLLBACK to COMMIT.
-- No real account, credential, entitlement or progress is selected or modified.
BEGIN;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '5s';

DO $vitality_verify$
DECLARE
  admin_role text := current_user;
  first_user uuid := gen_random_uuid();
  second_user uuid := gen_random_uuid();
  first_plan uuid := gen_random_uuid();
  second_plan uuid := gen_random_uuid();
  fixture_key text := gen_random_uuid()::text;
  snapshot jsonb;
  saved jsonb;
  initial_state jsonb;
  updated_state jsonb;
  rejected boolean;
  principal text;
  checks text[] := ARRAY[]::text[];
BEGIN
  IF to_regclass('spm_vitality.entitlements') IS NULL
     OR to_regclass('spm_vitality.training_progress') IS NULL THEN
    RAISE EXCEPTION 'Vitality schema is not installed';
  END IF;

  -- Existing profile triggers may create rows for these synthetic identities;
  -- they are part of the same transaction and are rolled back with this fixture.
  INSERT INTO auth.users
    (id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (first_user, 'authenticated', 'authenticated',
     'spm-vitality-infra-qa+' || fixture_key || '-a@example.invalid',
     '{"provider":"email","providers":["email"]}'::jsonb,
     jsonb_build_object('full_name','Vitality infrastructure QA (synthetic)',
       'alias','VQA-' || left(first_user::text,8),'locale','es'), now(), now()),
    (second_user, 'authenticated', 'authenticated',
     'spm-vitality-infra-qa+' || fixture_key || '-b@example.invalid',
     '{"provider":"email","providers":["email"]}'::jsonb,
     jsonb_build_object('full_name','Vitality infrastructure QA (synthetic)',
       'alias','VQA-' || left(second_user::text,8),'locale','es'), now(), now());

  EXECUTE 'SET LOCAL ROLE service_role';
  IF public.spm_vitality_training_read(first_user) IS NOT NULL THEN
    RAISE EXCEPTION 'An authenticated identity without a Vitality entitlement received access';
  END IF;
  checks := array_append(checks, 'identity_without_entitlement_denied');
  EXECUTE format('SET LOCAL ROLE %I', admin_role);

  INSERT INTO spm_vitality.entitlements (id, user_id, source_reference, created_at)
  VALUES
    (first_plan, first_user, 'vitality-infra-qa:' || fixture_key || ':a', now() - interval '2 days'),
    (second_plan, second_user, 'vitality-infra-qa:' || fixture_key || ':b', now() - interval '2 days');

  EXECUTE 'SET LOCAL ROLE service_role';
  snapshot := public.spm_vitality_training_read(first_user);
  IF snapshot->>'productKey' IS DISTINCT FROM 'vitality'
     OR snapshot->>'userId' IS DISTINCT FROM first_user::text
     OR snapshot->>'planId' IS DISTINCT FROM first_plan::text
     OR snapshot->>'revision' IS DISTINCT FROM '0'
     OR snapshot#>>'{state,day}' IS DISTINCT FROM '1'
     OR snapshot#>'{state,answers}' IS DISTINCT FROM '{}'::jsonb
     OR snapshot#>'{state,completed}' IS DISTINCT FROM '[]'::jsonb THEN
    RAISE EXCEPTION 'Initial Vitality read did not return its own truthful state';
  END IF;
  initial_state := snapshot->'state';
  checks := array_append(checks, 'own_entitlement_initial_state');

  snapshot := public.spm_vitality_training_read(second_user);
  IF snapshot->>'userId' IS DISTINCT FROM second_user::text
     OR snapshot->>'planId' IS DISTINCT FROM second_plan::text THEN
    RAISE EXCEPTION 'Second identity did not receive its own plan';
  END IF;
  IF public.spm_vitality_training_write(first_user, second_plan, 0, initial_state) IS NOT NULL THEN
    RAISE EXCEPTION 'Cross-user plan write was accepted';
  END IF;
  checks := array_append(checks, 'cross_user_plan_write_denied');

  updated_state := jsonb_set(initial_state, '{welcomeSeen}', 'true'::jsonb);
  saved := public.spm_vitality_training_write(first_user, first_plan, 0, updated_state);
  IF saved->>'userId' IS DISTINCT FROM first_user::text
     OR saved->>'planId' IS DISTINCT FROM first_plan::text
     OR saved->>'revision' IS DISTINCT FROM '1'
     OR saved#>'{state,welcomeSeen}' IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION 'Own Vitality write did not increment its revision';
  END IF;
  checks := array_append(checks, 'own_write_and_revision');

  saved := public.spm_vitality_training_write(first_user, first_plan, 0, initial_state);
  IF saved->>'conflict' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Stale revision did not produce a CAS conflict';
  END IF;
  snapshot := public.spm_vitality_training_read(first_user);
  IF snapshot->>'revision' IS DISTINCT FROM '1'
     OR snapshot#>'{state,welcomeSeen}' IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION 'A conflicting write changed existing progress';
  END IF;
  checks := array_append(checks, 'stale_write_denied_without_mutation');

  rejected := false;
  BEGIN
    PERFORM public.spm_vitality_training_write(first_user, first_plan, 1, updated_state - 'answers');
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'Invalid Vitality state' THEN rejected := true; ELSE RAISE; END IF;
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'Malformed state was accepted'; END IF;
  checks := array_append(checks, 'malformed_state_denied');

  EXECUTE format('SET LOCAL ROLE %I', admin_role);
  UPDATE spm_vitality.entitlements SET state = 'revoked' WHERE id = first_plan;
  UPDATE spm_vitality.entitlements SET expires_at = now() - interval '1 day' WHERE id = second_plan;
  EXECUTE 'SET LOCAL ROLE service_role';
  IF public.spm_vitality_training_read(first_user) IS NOT NULL
     OR public.spm_vitality_training_write(first_user, first_plan, 1, updated_state) IS NOT NULL THEN
    RAISE EXCEPTION 'Revoked entitlement remained usable';
  END IF;
  IF public.spm_vitality_training_read(second_user) IS NOT NULL
     OR public.spm_vitality_training_write(second_user, second_plan, 0, initial_state) IS NOT NULL THEN
    RAISE EXCEPTION 'Expired entitlement remained usable';
  END IF;
  checks := array_append(checks, 'revoked_entitlement_denied');
  checks := array_append(checks, 'expired_entitlement_denied');
  EXECUTE format('SET LOCAL ROLE %I', admin_role);

  -- Check effective grants and execute each denial under the actual restricted
  -- database role. Setting a request JSON user ID cannot satisfy these checks.
  FOREACH principal IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF has_schema_privilege(principal, 'spm_vitality', 'USAGE')
       OR has_table_privilege(principal, 'spm_vitality.entitlements', 'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege(principal, 'spm_vitality.training_progress', 'SELECT,INSERT,UPDATE,DELETE')
       OR has_function_privilege(principal, 'public.spm_vitality_training_read(uuid)', 'EXECUTE')
       OR has_function_privilege(principal, 'public.spm_vitality_training_write(uuid,uuid,bigint,jsonb)', 'EXECUTE') THEN
      RAISE EXCEPTION 'Unexpected effective Vitality privilege for %', principal;
    END IF;

    EXECUTE format('SET LOCAL ROLE %I', principal);
    rejected := false;
    BEGIN
      PERFORM public.spm_vitality_training_read(first_user);
    EXCEPTION WHEN insufficient_privilege THEN rejected := true;
    END;
    IF NOT rejected THEN RAISE EXCEPTION 'Read RPC allowed restricted role %', principal; END IF;
    rejected := false;
    BEGIN
      PERFORM public.spm_vitality_training_write(first_user, first_plan, 1, updated_state);
    EXCEPTION WHEN insufficient_privilege THEN rejected := true;
    END;
    IF NOT rejected THEN RAISE EXCEPTION 'Write RPC allowed restricted role %', principal; END IF;
    rejected := false;
    BEGIN
      PERFORM entitlement_id FROM spm_vitality.training_progress WHERE entitlement_id = first_plan;
    EXCEPTION WHEN insufficient_privilege THEN rejected := true;
    END;
    IF NOT rejected THEN RAISE EXCEPTION 'Direct progress access allowed restricted role %', principal; END IF;
    EXECUTE format('SET LOCAL ROLE %I', admin_role);
    checks := array_append(checks, principal || '_schema_tables_and_rpcs_denied');
  END LOOP;

  PERFORM set_config('spm_vitality.qa_result', jsonb_build_object(
    'status', 'passed', 'checks', checks, 'synthetic_users', 2,
    'persistent_changes', false, 'transaction_end', 'ROLLBACK'
  )::text, true);
END;
$vitality_verify$;

SELECT current_setting('spm_vitality.qa_result', true)::jsonb AS vitality_verification;
ROLLBACK;
