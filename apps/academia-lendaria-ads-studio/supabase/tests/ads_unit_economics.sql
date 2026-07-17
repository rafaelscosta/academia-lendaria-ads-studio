-- pgTAP — persistência e isolamento da Tela 1 (unit economics).
begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id)
values ('13000000-0000-0000-0000-000000000001');

insert into public.workspaces (id, name)
values
  ('23000000-0000-0000-0000-000000000001', 'Workspace A'),
  ('23000000-0000-0000-0000-000000000002', 'Workspace B');

insert into public.workspace_members (workspace_id, user_id)
values ('23000000-0000-0000-0000-000000000001', '13000000-0000-0000-0000-000000000001');

insert into public.marketing_projects (id, workspace_id, slug, name)
values
  ('33000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', 'project-a', 'Project A'),
  ('33000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000002', 'project-b', 'Project B');

insert into public.ads_campaigns (id, workspace_id, project_id, name)
values
  ('43000000-0000-0000-0000-000000000001', '23000000-0000-0000-0000-000000000001', '33000000-0000-0000-0000-000000000001', 'Campaign A'),
  ('43000000-0000-0000-0000-000000000002', '23000000-0000-0000-0000-000000000002', '33000000-0000-0000-0000-000000000002', 'Campaign B');

select has_table('public', 'ads_unit_economics', 'ads_unit_economics table is present');
select has_column('public', 'ads_unit_economics', 'campaign_id', 'unit economics is keyed by campaign');
select has_column('public', 'ads_unit_economics', 'product_price_cents', 'money is persisted in cents');
select has_column('public', 'ads_unit_economics', 'gross_margin_pct', 'margin is persisted in percentage points');
select has_column('public', 'ads_unit_economics', 'computed_at', 'derived values carry a computation timestamp');
select ok(
  has_table_privilege('authenticated', 'public.ads_unit_economics', 'SELECT')
  and has_table_privilege('authenticated', 'public.ads_unit_economics', 'INSERT')
  and has_table_privilege('service_role', 'public.ads_unit_economics', 'SELECT'),
  'authenticated and service_role have the expected table privileges'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '13000000-0000-0000-0000-000000000001', true);

select lives_ok(
  $$ insert into public.ads_unit_economics (
       campaign_id, workspace_id, product_price_cents, gross_margin_pct,
       ad_spend_monthly_cents, customers_monthly, repeat_purchase_rate,
       avg_customer_lifespan_months, order_bump, upsells, health
     ) values (
       '43000000-0000-0000-0000-000000000001',
       '23000000-0000-0000-0000-000000000001',
       99700, 72, 300000, 20, 1.5, 8, '{}'::jsonb, '[]'::jsonb, 'green'
     ) $$,
  'a workspace member can persist unit economics for its campaign'
);

select is(
  (select count(*)::integer from public.ads_unit_economics),
  1,
  'the active workspace sees its persisted economics row'
);

select throws_ok(
  $$ insert into public.ads_unit_economics (
       campaign_id, workspace_id, product_price_cents, gross_margin_pct,
       ad_spend_monthly_cents, customers_monthly, repeat_purchase_rate,
       avg_customer_lifespan_months
     ) values (
       '43000000-0000-0000-0000-000000000002',
       '23000000-0000-0000-0000-000000000002',
       100, 50, 100, 1, 0, 1
     ) $$,
  '42501',
  'new row violates row-level security policy for table "ads_unit_economics"',
  'RLS rejects writes to another workspace'
);

select * from finish();
rollback;
