-- Existing SPM Admin project only, after elite/admin-ledger.sql.
-- All products, orders, sales, payments and delivery records below are inside
-- this transaction. No merchant endpoint or mail dispatcher is called.
-- The launch price is the user's confirmed COP 193,000 = 19,300,000 cents.
-- Browser Origin and the service credential are checked by the proxy/Edge;
-- the SQL function must remain unavailable to anon/authenticated callers.
-- Never change the final ROLLBACK to COMMIT.
BEGIN;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '5s';

DO $elite_admin_verify$
DECLARE
  admin_role text := current_user;
  elite_product uuid;
  purchase uuid := gen_random_uuid();
  other_purchase uuid := gen_random_uuid();
  account uuid := gen_random_uuid();
  other_account uuid := gen_random_uuid();
  fixture_reference text := 'SPM-ELITE-20000101-' || upper(encode(extensions.gen_random_bytes(8),'hex'));
  wrong_reference text := 'SPM-CONTROL-20000101-' || upper(encode(extensions.gen_random_bytes(6),'hex'));
  fixture_tx text := 'elite-admin-qa-' || gen_random_uuid()::text;
  other_tx text := 'elite-admin-qa-' || gen_random_uuid()::text;
  launch_amount bigint := 19300000;
  payment jsonb;
  patch jsonb;
  accepted boolean;
  rejected boolean;
  principal text;
  order_row public.spm_elite_orders%ROWTYPE;
  original_ids jsonb;
  checks text[] := ARRAY[]::text[];
BEGIN
  IF to_regclass('public.spm_elite_orders') IS NULL
    OR to_regprocedure('public.spm_elite_sale(jsonb)') IS NULL THEN RAISE EXCEPTION 'Elite Admin ledger is not installed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='public.spm_elite_orders'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'Elite Admin order RLS is not enabled';
  END IF;
  IF EXISTS(SELECT 1 FROM pg_proc WHERE oid='public.spm_elite_sale(jsonb)'::regprocedure AND prosecdef) THEN
    RAISE EXCEPTION 'Elite Admin ledger unexpectedly uses definer rights';
  END IF;
  IF EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid='public.spm_elite_orders'::regclass AND NOT attisdropped
    AND attname=ANY(ARRAY['assessment_id','answers','assessment','profile','health','medical_history'])) THEN
    RAISE EXCEPTION 'Elite accounting table contains clinical evaluation columns';
  END IF;
  checks:=array_append(checks,'service_invoker_rls_and_no_clinical_ledger_columns');

  -- Any pre-existing Elite product is restored by the final ROLLBACK.
  INSERT INTO public.products(sku,name,kind,price_minor,currency,status)
    VALUES('SPM-ELITE','SPM Elite','program',launch_amount,'COP','active')
    ON CONFLICT(sku) DO UPDATE SET name=EXCLUDED.name,kind=EXCLUDED.kind,
      price_minor=EXCLUDED.price_minor,currency=EXCLUDED.currency,status=EXCLUDED.status
    RETURNING id INTO elite_product;
  UPDATE public.products SET status='draft' WHERE id=elite_product;
  EXECUTE 'SET LOCAL ROLE service_role';
  IF public.spm_elite_sale(jsonb_build_object('op','ready','amount',launch_amount,'currency','COP')) THEN
    RAISE EXCEPTION 'An inactive Elite product accepted another product as fallback';
  END IF;
  EXECUTE format('SET LOCAL ROLE %I',admin_role);
  UPDATE public.products SET status='active' WHERE id=elite_product;
  EXECUTE 'SET LOCAL ROLE service_role';
  IF public.spm_elite_sale(jsonb_build_object('op','ready','amount',launch_amount-100))
    OR public.spm_elite_sale(jsonb_build_object('op','ready','amount',0)) THEN
    RAISE EXCEPTION 'Readiness accepted a wrong or zero amount';
  END IF;
  IF NOT public.spm_elite_sale(jsonb_build_object('op','ready','amount',launch_amount,'currency','COP')) THEN
    RAISE EXCEPTION 'Confirmed Elite price was not ready';
  END IF;
  accepted := public.spm_elite_sale(jsonb_build_object('op','reserve','reference',fixture_reference,'purchase',purchase,'amount',launch_amount,'currency','COP'));
  IF accepted IS DISTINCT FROM true THEN RAISE EXCEPTION 'Elite ledger reservation failed'; END IF;
  IF public.spm_elite_sale(jsonb_build_object('op','reserve','reference',fixture_reference,'purchase',other_purchase,'amount',launch_amount,'currency','COP')) THEN
    RAISE EXCEPTION 'Another purchase identity reused the reservation';
  END IF;
  rejected:=false;
  BEGIN
    accepted:=public.spm_elite_sale(jsonb_build_object('op','reserve','reference',wrong_reference,'purchase',other_purchase,'amount',launch_amount,'currency','COP'));
    rejected:=accepted IS DISTINCT FROM true;
  EXCEPTION WHEN check_violation THEN rejected:=true;
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'Control reference was reserved as Elite'; END IF;
  SELECT * INTO order_row FROM public.spm_elite_orders WHERE reference=fixture_reference;
  IF order_row.product_id IS DISTINCT FROM elite_product OR order_row.purchase_id IS DISTINCT FROM purchase
    OR order_row.amount_minor IS DISTINCT FROM launch_amount OR order_row.payment_id IS NOT NULL THEN
    RAISE EXCEPTION 'Reservation lost its SKU, price or purchase binding';
  END IF;
  checks:=array_append(checks,'exact_elite_sku_price_reference_and_purchase_binding');

  EXECUTE format('SET LOCAL ROLE %I',admin_role);
  UPDATE public.products SET price_minor=launch_amount+10000 WHERE id=elite_product;
  EXECUTE 'SET LOCAL ROLE service_role';
  IF NOT public.spm_elite_sale(jsonb_build_object('op','reserve','reference',fixture_reference,'purchase',purchase,'amount',launch_amount,'currency','COP')) THEN
    RAISE EXCEPTION 'A price change prevented resuming an existing price snapshot';
  END IF;
  IF (SELECT amount_minor FROM public.spm_elite_orders WHERE reference=fixture_reference) IS DISTINCT FROM launch_amount THEN
    RAISE EXCEPTION 'A reservation was repriced';
  END IF;
  checks:=array_append(checks,'reserved_price_survives_later_catalog_price_change');

  payment:=jsonb_build_object('op','record','reference',fixture_reference,'purchase',purchase,
    'transaction',fixture_tx,'amount',launch_amount,'currency','COP','status','APPROVED');
  FOREACH patch IN ARRAY ARRAY[jsonb_build_object('amount',launch_amount-100),jsonb_build_object('currency','USD'),
    jsonb_build_object('status','PENDING'),jsonb_build_object('reference',wrong_reference),jsonb_build_object('purchase',other_purchase)] LOOP
    IF public.spm_elite_sale(payment||patch) THEN RAISE EXCEPTION 'Mismatched payment was recorded by the ledger'; END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM public.sales WHERE reference=fixture_reference) THEN RAISE EXCEPTION 'A rejected payment created a sale'; END IF;
  IF NOT public.spm_elite_sale(payment) THEN RAISE EXCEPTION 'Correct synthetic Elite payment was not recorded'; END IF;
  SELECT * INTO order_row FROM public.spm_elite_orders WHERE reference=fixture_reference;
  original_ids:=jsonb_build_object('sale',order_row.sale_id,'payment',order_row.payment_id,'delivery',order_row.delivery_id);
  IF order_row.sale_id IS NULL OR order_row.payment_id IS NULL OR order_row.delivery_id IS NULL THEN
    RAISE EXCEPTION 'Approved payment did not produce complete accounting references';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.sales s JOIN public.payments p ON p.sale_id=s.id
    JOIN public.sale_items i ON i.sale_id=s.id JOIN public.deliveries d ON d.sale_item_id=i.id
    WHERE s.id=order_row.sale_id AND s.reference=fixture_reference AND s.channel='wompi' AND s.currency='COP'
      AND s.total_minor=launch_amount AND s.status='approved' AND p.id=order_row.payment_id
      AND p.provider='wompi' AND p.external_id=fixture_tx AND p.amount_minor=launch_amount AND p.currency='COP'
      AND p.status='approved' AND i.product_id=elite_product AND i.quantity=1 AND i.unit_price_minor=launch_amount
      AND d.id=order_row.delivery_id AND d.status='pending') THEN
    RAISE EXCEPTION 'Accounting row amounts, currency, source or product are inconsistent';
  END IF;
  IF NOT public.spm_elite_sale(payment) THEN RAISE EXCEPTION 'Identical payment replay was not idempotent'; END IF;
  IF public.spm_elite_sale(payment||jsonb_build_object('transaction',other_tx)) THEN
    RAISE EXCEPTION 'Different transaction replaced an existing payment';
  END IF;
  SELECT * INTO order_row FROM public.spm_elite_orders WHERE reference=fixture_reference;
  IF original_ids IS DISTINCT FROM jsonb_build_object('sale',order_row.sale_id,'payment',order_row.payment_id,'delivery',order_row.delivery_id)
    OR (SELECT count(*) FROM public.sales WHERE reference=fixture_reference)<>1
    OR (SELECT count(*) FROM public.sale_items WHERE sale_id=order_row.sale_id)<>1
    OR (SELECT count(*) FROM public.payments WHERE sale_id=order_row.sale_id)<>1
    OR (SELECT count(*) FROM public.webhook_events WHERE provider='wompi' AND event_id='wompi:prod:'||fixture_tx||':APPROVED')<>1 THEN
    RAISE EXCEPTION 'Payment replay duplicated or changed accounting rows';
  END IF;
  checks:=array_append(checks,'wrong_payment_denial_cop_cents_idempotent_sale_and_transaction_identity');

  IF public.spm_elite_sale(jsonb_build_object('op','finish','reference',fixture_reference,'purchase',purchase,'transaction',other_tx,'account',account,'amount',launch_amount,'currency','COP')) THEN
    RAISE EXCEPTION 'A wrong transaction finished delivery';
  END IF;
  accepted:=public.spm_elite_sale(jsonb_build_object('op','finish','reference',fixture_reference,'purchase',purchase,'transaction',fixture_tx,'account',account,'amount',launch_amount,'currency','COP'));
  IF accepted IS DISTINCT FROM true THEN RAISE EXCEPTION 'Matched synthetic account could not finish delivery'; END IF;
  IF NOT public.spm_elite_sale(jsonb_build_object('op','finish','reference',fixture_reference,'purchase',purchase,'transaction',fixture_tx,'account',account,'amount',launch_amount,'currency','COP')) THEN
    RAISE EXCEPTION 'Repeated delivery finish was not idempotent';
  END IF;
  IF public.spm_elite_sale(jsonb_build_object('op','finish','reference',fixture_reference,'purchase',purchase,'transaction',fixture_tx,'account',other_account,'amount',launch_amount,'currency','COP')) THEN
    RAISE EXCEPTION 'Another account took over a completed delivery';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.spm_elite_orders o JOIN public.deliveries d ON d.id=o.delivery_id
    WHERE o.reference=fixture_reference AND o.account_id=account AND d.status='sent' AND d.attempts=1) THEN
    RAISE EXCEPTION 'Delivery acknowledgement duplicated or changed its account';
  END IF;
  checks:=array_append(checks,'delivery_account_binding_and_idempotent_finish');
  EXECUTE format('SET LOCAL ROLE %I',admin_role);

  FOREACH principal IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF has_function_privilege(principal,'public.spm_elite_sale(jsonb)','EXECUTE')
      OR has_table_privilege(principal,'public.spm_elite_orders','SELECT,INSERT,UPDATE,DELETE') THEN
      RAISE EXCEPTION 'Restricted role has Elite ledger privileges: %',principal;
    END IF;
    EXECUTE format('SET LOCAL ROLE %I',principal);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('role',principal,'paid',true,'productKey','elite')::text,true);
    rejected:=false;
    BEGIN PERFORM public.spm_elite_sale(payment); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'A client approval claim reached the ledger RPC'; END IF;
    rejected:=false;
    BEGIN PERFORM reference FROM public.spm_elite_orders WHERE reference=fixture_reference; EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
    IF NOT rejected THEN RAISE EXCEPTION 'Restricted role directly read the ledger order'; END IF;
    EXECUTE format('SET LOCAL ROLE %I',admin_role);
    checks:=array_append(checks,principal||'_ledger_and_table_access_denied');
  END LOOP;
  PERFORM set_config('spm_elite.admin_qa_result',jsonb_build_object('status','passed','checks',checks,
    'amount_cop',193000,'amount_minor',launch_amount,'external_calls',0,'persistent_changes',false,'transaction_end','ROLLBACK')::text,true);
END;
$elite_admin_verify$;
SELECT current_setting('spm_elite.admin_qa_result',true)::jsonb AS elite_admin_verification;
ROLLBACK;
