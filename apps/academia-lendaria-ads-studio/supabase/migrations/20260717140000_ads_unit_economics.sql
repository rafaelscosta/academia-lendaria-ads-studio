-- Persistência da Tela 1 (Setup Produto + Unit Economics).
--
-- O Studio já possuía o contrato de leitura/upsert desta relação, mas a tabela
-- nunca havia sido materializada no domínio privado. Isso fazia a rota legada
-- gerar 404 em toda abertura do wizard e deixava o Gate #1 sem sua fonte
-- server-side. Esta migration apenas cria a relação ausente, seus índices,
-- grants e isolamento por workspace; não altera nem remove dados existentes.

create table if not exists public.ads_unit_economics (
  campaign_id uuid primary key
    references public.ads_campaigns(id) on delete cascade,
  workspace_id uuid not null
    references public.workspaces(id) on delete cascade,
  product_price_cents bigint not null check (product_price_cents >= 0),
  gross_margin_pct numeric(6, 3) not null check (gross_margin_pct between 0 and 100),
  ad_spend_monthly_cents bigint not null check (ad_spend_monthly_cents >= 0),
  customers_monthly integer not null check (customers_monthly >= 0),
  repeat_purchase_rate numeric(12, 6) not null check (repeat_purchase_rate >= 0),
  avg_customer_lifespan_months numeric(12, 6) not null check (avg_customer_lifespan_months >= 0),
  order_bump jsonb not null default '{}'::jsonb
    check (jsonb_typeof(order_bump) = 'object'),
  upsells jsonb not null default '[]'::jsonb
    check (jsonb_typeof(upsells) = 'array'),
  cac_cents bigint,
  ltv_cents bigint,
  ltv_cac numeric(18, 6),
  payback_months numeric(18, 6),
  max_cpa_cents bigint,
  breakeven_roas numeric(18, 6),
  health text check (health in ('green', 'yellow', 'red')),
  computed_at timestamptz not null default now()
);

create index if not exists ads_unit_economics_workspace_idx
  on public.ads_unit_economics(workspace_id);

alter table public.ads_unit_economics enable row level security;

drop policy if exists "workspace members manage ads unit economics"
  on public.ads_unit_economics;
create policy "workspace members manage ads unit economics"
on public.ads_unit_economics for all to authenticated
using ((select private.is_workspace_member(workspace_id)))
with check ((select private.is_workspace_member(workspace_id)));

grant select, insert, update, delete on public.ads_unit_economics to authenticated;
grant select, insert, update, delete on public.ads_unit_economics to service_role;
