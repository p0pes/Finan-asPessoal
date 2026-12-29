-- ============================================================================
-- Finanças Pessoal — Schema Multiusuário para Supabase (Postgres + Auth + RLS)
-- ============================================================================
-- Execute este script no SQL Editor do seu projeto no Supabase:
--   Dashboard Supabase -> SQL Editor -> New query -> Cole tudo e clique em Run.
-- ============================================================================

-- 1. Perfil, renda mensal e cofrinhos de cada usuário
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  user_name text not null default 'Usuário',
  monthly_income numeric not null default 0,
  vaults jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

-- Permissões explícitas apenas para usuários autenticados (RLS controla as linhas)
revoke all on public.user_profiles from anon;
revoke all on public.user_pluggy_credentials from anon;
revoke all on public.user_sync_cache from anon;

grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert, update, delete on public.user_pluggy_credentials to authenticated;
grant select, insert, update, delete on public.user_sync_cache to authenticated;

-- ============================================================================
-- Row Level Security (RLS): garante que cada usuário só acesse os PRÓPRIOS dados
-- ============================================================================

alter table public.user_profiles enable row level security;
alter table public.user_pluggy_credentials enable row level security;
alter table public.user_sync_cache enable row level security;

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
