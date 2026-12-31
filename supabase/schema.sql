-- ============================================================================
-- Finanças Pessoal — Schema Multiusuário para Supabase (Postgres + Auth + RLS)
-- ============================================================================
-- Execute este script no SQL Editor do seu projeto no Supabase:
--   Dashboard Supabase -> SQL Editor -> New query -> Cole tudo e clique em Run.
-- ============================================================================

-- 1. Perfil, renda mensal, cofrinhos e status de onboarding de cada usuário
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  user_name text not null default 'Usuário',
  monthly_income numeric not null default 0,
  vaults jsonb not null default '[]'::jsonb,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles
  add column if not exists onboarding_completed boolean not null default false;

-- 2. Credenciais da Pluggy de cada usuário (armazenadas criptografadas com AES-256-GCM)
create table if not exists public.user_pluggy_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  client_id_enc text,
  client_secret_enc text,
  item_bradesco_enc text,
  item_mercadopago_enc text,
  item_nubank_enc text,
  updated_at timestamptz not null default now()
);

-- 3. Cache da última sincronização Open Finance + CDI por usuário
create table if not exists public.user_sync_cache (
  user_id uuid primary key references auth.users(id) on delete cascade,
  synced_at timestamptz not null default now(),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- 4. Contas & Compromissos planejados (únicos, parcelados, fixos e entradas extras)
create table if not exists public.user_commitments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  direction text not null default 'expense' check (direction in ('expense', 'income')),
  category text not null default 'pessoal' check (
    category in (
      'pessoal',
      'emprestimo',
      'moradia',
      'assinatura',
      'boleto',
      'saude',
      'transporte',
      'educacao',
      'lazer',
      'renda_extra',
      'outro'
    )
  ),
  kind text not null check (kind in ('once', 'installment', 'recurring')),
  amount numeric not null check (amount > 0),
  start_month text not null check (start_month ~ '^[0-9]{4}-[0-9]{2}$'),
  due_day integer check (due_day is null or (due_day between 1 and 31)),
  total_installments integer check (
    total_installments is null or (total_installments between 1 and 120)
  ),
  end_month text check (end_month is null or end_month ~ '^[0-9]{4}-[0-9]{2}$'),
  counterparty text,
  notes text,
  paid_months jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_commitments_user_id_idx
  on public.user_commitments (user_id, start_month);

-- 5. Preferências personalizadas da aba Câmbio & Dólar por usuário
create table if not exists public.user_dollar_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_vet numeric check (target_vet is null or target_vet >= 0),
  custom_spreads jsonb not null default '{}'::jsonb,
  custom_iof_travel numeric check (
    custom_iof_travel is null or (custom_iof_travel >= 0 and custom_iof_travel <= 25)
  ),
  custom_iof_invest numeric check (
    custom_iof_invest is null or (custom_iof_invest >= 0 and custom_iof_invest <= 25)
  ),
  preferred_purpose text not null default 'travel' check (
    preferred_purpose in ('travel', 'invest')
  ),
  updated_at timestamptz not null default now()
);

-- 6. Carteira de compras reais de dólar (cálculo de Preço Médio / DCA)
create table if not exists public.user_dollar_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purchased_at date not null default current_date,
  platform text not null,
  usd_amount numeric not null check (usd_amount > 0),
  brl_total numeric not null check (brl_total > 0),
  effective_rate numeric not null check (effective_rate > 0),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists user_dollar_purchases_user_id_idx
  on public.user_dollar_purchases (user_id, purchased_at desc);

-- Permissões explícitas apenas para usuários autenticados (RLS controla as linhas)
revoke all on public.user_profiles from anon;
revoke all on public.user_pluggy_credentials from anon;
revoke all on public.user_sync_cache from anon;
revoke all on public.user_commitments from anon;
revoke all on public.user_dollar_preferences from anon;
revoke all on public.user_dollar_purchases from anon;

grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert, update, delete on public.user_pluggy_credentials to authenticated;
grant select, insert, update, delete on public.user_sync_cache to authenticated;
grant select, insert, update, delete on public.user_commitments to authenticated;
grant select, insert, update, delete on public.user_dollar_preferences to authenticated;
grant select, insert, update, delete on public.user_dollar_purchases to authenticated;

-- ============================================================================
-- Row Level Security (RLS): garante que cada usuário só acesse os PRÓPRIOS dados
-- ============================================================================

alter table public.user_profiles enable row level security;
alter table public.user_pluggy_credentials enable row level security;
alter table public.user_sync_cache enable row level security;
alter table public.user_commitments enable row level security;
alter table public.user_dollar_preferences enable row level security;
alter table public.user_dollar_purchases enable row level security;

-- Políticas para user_profiles
drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
  on public.user_profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_profiles_delete_own" on public.user_profiles;
create policy "user_profiles_delete_own"
  on public.user_profiles for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para user_pluggy_credentials
drop policy if exists "user_pluggy_credentials_select_own" on public.user_pluggy_credentials;
create policy "user_pluggy_credentials_select_own"
  on public.user_pluggy_credentials for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_pluggy_credentials_insert_own" on public.user_pluggy_credentials;
create policy "user_pluggy_credentials_insert_own"
  on public.user_pluggy_credentials for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_pluggy_credentials_update_own" on public.user_pluggy_credentials;
create policy "user_pluggy_credentials_update_own"
  on public.user_pluggy_credentials for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_pluggy_credentials_delete_own" on public.user_pluggy_credentials;
create policy "user_pluggy_credentials_delete_own"
  on public.user_pluggy_credentials for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para user_sync_cache
drop policy if exists "user_sync_cache_select_own" on public.user_sync_cache;
create policy "user_sync_cache_select_own"
  on public.user_sync_cache for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_sync_cache_insert_own" on public.user_sync_cache;
create policy "user_sync_cache_insert_own"
  on public.user_sync_cache for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_sync_cache_update_own" on public.user_sync_cache;
create policy "user_sync_cache_update_own"
  on public.user_sync_cache for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_sync_cache_delete_own" on public.user_sync_cache;
create policy "user_sync_cache_delete_own"
  on public.user_sync_cache for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para user_commitments
drop policy if exists "user_commitments_select_own" on public.user_commitments;
create policy "user_commitments_select_own"
  on public.user_commitments for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_commitments_insert_own" on public.user_commitments;
create policy "user_commitments_insert_own"
  on public.user_commitments for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_commitments_update_own" on public.user_commitments;
create policy "user_commitments_update_own"
  on public.user_commitments for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_commitments_delete_own" on public.user_commitments;
create policy "user_commitments_delete_own"
  on public.user_commitments for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para user_dollar_preferences
drop policy if exists "user_dollar_preferences_select_own" on public.user_dollar_preferences;
create policy "user_dollar_preferences_select_own"
  on public.user_dollar_preferences for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_dollar_preferences_insert_own" on public.user_dollar_preferences;
create policy "user_dollar_preferences_insert_own"
  on public.user_dollar_preferences for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_dollar_preferences_update_own" on public.user_dollar_preferences;
create policy "user_dollar_preferences_update_own"
  on public.user_dollar_preferences for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_dollar_preferences_delete_own" on public.user_dollar_preferences;
create policy "user_dollar_preferences_delete_own"
  on public.user_dollar_preferences for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para user_dollar_purchases
drop policy if exists "user_dollar_purchases_select_own" on public.user_dollar_purchases;
create policy "user_dollar_purchases_select_own"
  on public.user_dollar_purchases for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_dollar_purchases_insert_own" on public.user_dollar_purchases;
create policy "user_dollar_purchases_insert_own"
  on public.user_dollar_purchases for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_dollar_purchases_update_own" on public.user_dollar_purchases;
create policy "user_dollar_purchases_update_own"
  on public.user_dollar_purchases for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_dollar_purchases_delete_own" on public.user_dollar_purchases;
create policy "user_dollar_purchases_delete_own"
  on public.user_dollar_purchases for delete
  to authenticated
  using ((select auth.uid()) = user_id);
