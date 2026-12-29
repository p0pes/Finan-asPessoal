import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptSecret, encryptSecret, maskSecret } from '@/lib/crypto';
import type { PluggyUserCredentials } from '@/lib/pluggy';
import type {
  AppProfileSettings,
  CofrinhoVault,
  PluggyCredentialsStatus,
} from '@/types/finance';

function createStarterVault(): CofrinhoVault {
  const today = new Date().toISOString().slice(0, 10);
  const nextYearMonth = `${new Date().getFullYear() + 1}-${String(
    new Date().getMonth() + 1
  ).padStart(2, '0')}`;

  return {
    id: 'meta-principal',
    name: 'Reserva / Meta',
    bank: 'nubank',
    bankLabel: 'Nubank',
    baseBalance: 0,
    baseDate: today,
    targetAmount: 5000,
    targetDate: nextYearMonth,
    cdiPercentage: 100,
    monthlyContributionPlan: 300,
    autoLinkBradescoCdb: false,
  };
}

export function createDefaultProfileSettings(
  fallbackName?: string
): AppProfileSettings {
  const cleanedName = fallbackName?.trim() || 'Usuário';
  return {
    userName: cleanedName.slice(0, 40),
    monthlyIncome: 0,
    vaults: [createStarterVault()],
  };
}

export async function getProfileSettings(
  supabase: SupabaseClient,
  userId: string,
  fallbackName?: string
): Promise<AppProfileSettings> {
  const defaults = createDefaultProfileSettings(fallbackName);

  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_name, monthly_income, vaults')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return defaults;
  }

  const parsedVaults = Array.isArray(data.vaults)
    ? (data.vaults as CofrinhoVault[])
    : [];

  return {
    userName:
      typeof data.user_name === 'string' && data.user_name.trim()
        ? data.user_name
        : defaults.userName,
    monthlyIncome:
      typeof data.monthly_income === 'number'
        ? data.monthly_income
        : Number(data.monthly_income) || defaults.monthlyIncome,
    vaults: parsedVaults.length > 0 ? parsedVaults : defaults.vaults,
  };
}

export async function saveProfileSettings(
  supabase: SupabaseClient,
  userId: string,
  partial: Partial<AppProfileSettings>,
  fallbackName?: string
): Promise<AppProfileSettings> {
  const current = await getProfileSettings(supabase, userId, fallbackName);
  const merged: AppProfileSettings = {
    userName: partial.userName ?? current.userName,
    monthlyIncome:
      typeof partial.monthlyIncome === 'number'
        ? partial.monthlyIncome
        : current.monthlyIncome,
    vaults: Array.isArray(partial.vaults) ? partial.vaults : current.vaults,
  };

  const { error } = await supabase.from('user_profiles').upsert(
    {
      user_id: userId,
      user_name: merged.userName,
      monthly_income: merged.monthlyIncome,
      vaults: merged.vaults,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(`Erro ao salvar perfil no Supabase: ${error.message}`);
  }

  return merged;
}

interface RawCredentialsRow {
  client_id_enc: string | null;
  client_secret_enc: string | null;
  item_bradesco_enc: string | null;
  item_mercadopago_enc: string | null;
  item_nubank_enc: string | null;
}

function safeDecrypt(enc: string | null | undefined): string | null {
  if (!enc) return null;
  try {
    return decryptSecret(enc);
  } catch {
    return null;
  }
}

export async function getUserPluggyCredentials(
  supabase: SupabaseClient,
  userId: string
): Promise<PluggyUserCredentials | null> {
  const { data, error } = await supabase
    .from('user_pluggy_credentials')
    .select(
      'client_id_enc, client_secret_enc, item_bradesco_enc, item_mercadopago_enc, item_nubank_enc'
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const row = data as RawCredentialsRow;
  const clientId = safeDecrypt(row.client_id_enc);
  const clientSecret = safeDecrypt(row.client_secret_enc);

  if (!clientId || !clientSecret) {
    return null;
  }

  return {
    clientId,
    clientSecret,
    itemBradesco: safeDecrypt(row.item_bradesco_enc),
    itemMercadoPago: safeDecrypt(row.item_mercadopago_enc),
    itemNubank: safeDecrypt(row.item_nubank_enc),
  };
}

export async function getUserPluggyCredentialsStatus(
  supabase: SupabaseClient,
  userId: string
): Promise<PluggyCredentialsStatus> {
  const creds = await getUserPluggyCredentials(supabase, userId);

  if (!creds) {
    return {
      configured: false,
      clientIdMasked: null,
      hasClientSecret: false,
      banks: {
        bradesco: null,
        mercadopago: null,
        nubank: null,
      },
    };
  }

  const hasAnyBank = Boolean(
    creds.itemBradesco || creds.itemMercadoPago || creds.itemNubank
  );

  return {
    configured: Boolean(creds.clientId && creds.clientSecret && hasAnyBank),
    clientIdMasked: maskSecret(creds.clientId),
    hasClientSecret: Boolean(creds.clientSecret),
    banks: {
      bradesco: maskSecret(creds.itemBradesco),
      mercadopago: maskSecret(creds.itemMercadoPago),
      nubank: maskSecret(creds.itemNubank),
    },
  };
}

export interface SavePluggyCredentialsInput {
  clientId?: string;
  clientSecret?: string;
  itemBradesco?: string | null;
  itemMercadoPago?: string | null;
  itemNubank?: string | null;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeCredentialValue(value: string): string {
  let cleaned = value.trim();
  // Remove prefixo tipo PLUGGY_CLIENT_ID=... caso a pessoa cole a linha inteira do .env
  cleaned = cleaned.replace(/^[A-Z0-9_]+\s*=\s*/i, '');
  // Remove aspas simples ou duplas nas pontas
  cleaned = cleaned.replace(/^["']|["']$/g, '').trim();
  return cleaned;
}

export async function saveUserPluggyCredentials(
  supabase: SupabaseClient,
  userId: string,
  input: SavePluggyCredentialsInput
): Promise<PluggyCredentialsStatus> {
  const existing = await getUserPluggyCredentials(supabase, userId);

  const nextClientId =
    typeof input.clientId === 'string' && input.clientId.trim()
      ? normalizeCredentialValue(input.clientId)
      : existing?.clientId ?? '';

  const nextClientSecret =
    typeof input.clientSecret === 'string' && input.clientSecret.trim()
      ? normalizeCredentialValue(input.clientSecret)
      : existing?.clientSecret ?? '';

  if (!nextClientId || !nextClientSecret) {
    throw new Error('Informe o Client ID e o Client Secret da Pluggy.');
  }

  if (!UUID_REGEX.test(nextClientId)) {
    throw new Error(
      'O Client ID da Pluggy deve estar no formato UUID (ex.: 12345678-1234-1234-1234-123456789abc). Verifique se você não inverteu Client ID com Client Secret ou se o navegador preencheu seu e-mail automaticamente.'
    );
  }

  const resolveBankItem = (
    label: string,
    incoming: string | null | undefined,
    current: string | null | undefined
  ): string | null => {
    if (incoming === undefined) return current ?? null;
    if (incoming === null) return null;
    const cleaned = normalizeCredentialValue(incoming);
    if (!cleaned) return null;
    if (!UUID_REGEX.test(cleaned)) {
      throw new Error(
        `O Item ID do ${label} deve estar no formato UUID (36 caracteres com hífens).`
      );
    }
    return cleaned;
  };

  const nextBradesco = resolveBankItem(
    'Bradesco',
    input.itemBradesco,
    existing?.itemBradesco
  );
  const nextMercadoPago = resolveBankItem(
    'Mercado Pago',
    input.itemMercadoPago,
    existing?.itemMercadoPago
  );
  const nextNubank = resolveBankItem('Nubank', input.itemNubank, existing?.itemNubank);

  const { error } = await supabase.from('user_pluggy_credentials').upsert(
    {
      user_id: userId,
      client_id_enc: encryptSecret(nextClientId),
      client_secret_enc: encryptSecret(nextClientSecret),
      item_bradesco_enc: nextBradesco ? encryptSecret(nextBradesco) : null,
      item_mercadopago_enc: nextMercadoPago ? encryptSecret(nextMercadoPago) : null,
      item_nubank_enc: nextNubank ? encryptSecret(nextNubank) : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(`Erro ao salvar credenciais no Supabase: ${error.message}`);
  }

  await clearCachedRawSync(supabase, userId);

  return {
    configured: Boolean(nextBradesco || nextMercadoPago || nextNubank),
    clientIdMasked: maskSecret(nextClientId),
    hasClientSecret: true,
    banks: {
      bradesco: maskSecret(nextBradesco),
      mercadopago: maskSecret(nextMercadoPago),
      nubank: maskSecret(nextNubank),
    },
  };
}

export async function getCachedRawSync<T>(
  supabase: SupabaseClient,
  userId: string
): Promise<{ syncedAt: string; payload: T } | null> {
  const { data, error } = await supabase
    .from('user_sync_cache')
    .select('synced_at, payload')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data || !data.payload) {
    return null;
  }

  return {
    syncedAt: String(data.synced_at),
    payload: data.payload as T,
  };
}

export async function saveCachedRawSync<T>(
  supabase: SupabaseClient,
  userId: string,
  syncedAt: string,
  payload: T
): Promise<void> {
  const { error } = await supabase.from('user_sync_cache').upsert(
    {
      user_id: userId,
      synced_at: syncedAt,
      payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    console.error('Falha ao gravar cache no Supabase:', error.message);
  }
}

export async function clearCachedRawSync(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  await supabase.from('user_sync_cache').delete().eq('user_id', userId);
}
