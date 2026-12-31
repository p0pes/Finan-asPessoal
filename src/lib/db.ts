import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptSecret, encryptSecret, maskSecret } from '@/lib/crypto';
import type { PluggyUserCredentials } from '@/lib/pluggy';
import type {
  AppProfileSettings,
  CofrinhoVault,
  CommitmentCategory,
  CommitmentDirection,
  CommitmentKind,
  DollarPurchaseEntry,
  DollarPurpose,
  DollarUserPreferences,
  PlannedCommitment,
  PluggyCredentialsStatus,
} from '@/types/finance';

function createStarterVault(): CofrinhoVault {
  const today = new Date().toISOString().slice(0, 10);
  const nextYearMonth = `${new Date().getFullYear() + 1}-${String(
    new Date().getMonth() + 1
  ).padStart(2, '0')}`;

  return {
    id: 'meta-principal',
    name: 'Reserva de Emergência',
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
    onboardingCompleted: false,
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
    .select('user_name, monthly_income, vaults, onboarding_completed')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return defaults;
  }

  const parsedVaults = Array.isArray(data.vaults)
    ? (data.vaults as CofrinhoVault[])
    : [];

  const monthlyIncome =
    typeof data.monthly_income === 'number'
      ? data.monthly_income
      : Number(data.monthly_income) || defaults.monthlyIncome;

  return {
    userName:
      typeof data.user_name === 'string' && data.user_name.trim()
        ? data.user_name
        : defaults.userName,
    monthlyIncome,
    vaults: parsedVaults.length > 0 ? parsedVaults : defaults.vaults,
    onboardingCompleted: Boolean(
      data.onboarding_completed === true || monthlyIncome > 0
    ),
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
    onboardingCompleted:
      typeof partial.onboardingCompleted === 'boolean'
        ? partial.onboardingCompleted
        : Boolean(current.onboardingCompleted),
  };

  const { error } = await supabase.from('user_profiles').upsert(
    {
      user_id: userId,
      user_name: merged.userName,
      monthly_income: merged.monthlyIncome,
      vaults: merged.vaults,
      onboarding_completed: merged.onboardingCompleted,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(`Erro ao salvar perfil no Supabase: ${error.message}`);
  }

  return merged;
}

// ============================================================================
// Credenciais Pluggy por Usuário (AES-256-GCM)
// ============================================================================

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
  cleaned = cleaned.replace(/^[A-Z0-9_]+\s*=\s*/i, '');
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
      'O Client ID da Pluggy deve estar no formato UUID (ex.: 12345678-1234-1234-1234-123456789abc). Verifique se você não inverteu Client ID com Client Secret.'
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
        `O código do banco (${label}) deve estar no formato UUID (36 caracteres com hífens).`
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

// ============================================================================
// Cache de Sincronização por Usuário
// ============================================================================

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

// ============================================================================
// Pilar 1: Contas & Compromissos (public.user_commitments)
// ============================================================================

interface RawCommitmentRow {
  id: string;
  user_id: string;
  title: string;
  direction: CommitmentDirection;
  category: CommitmentCategory;
  kind: CommitmentKind;
  amount: number | string;
  start_month: string;
  due_day: number | null;
  total_installments: number | null;
  end_month: string | null;
  counterparty: string | null;
  notes: string | null;
  paid_months: unknown;
  active: boolean;
  created_at: string;
}

function mapCommitmentRow(row: RawCommitmentRow): PlannedCommitment {
  const paidMonths = Array.isArray(row.paid_months)
    ? row.paid_months.filter((m): m is string => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m))
    : [];

  return {
    id: row.id,
    title: row.title,
    direction: row.direction === 'income' ? 'income' : 'expense',
    category: row.category ?? 'pessoal',
    kind: row.kind,
    amount: Number(row.amount) || 0,
    startMonth: row.start_month,
    dueDay: typeof row.due_day === 'number' ? row.due_day : null,
    totalInstallments:
      typeof row.total_installments === 'number' ? row.total_installments : null,
    endMonth: typeof row.end_month === 'string' ? row.end_month : null,
    counterparty: row.counterparty ?? null,
    notes: row.notes ?? null,
    paidMonths,
    active: row.active !== false,
    createdAt: row.created_at,
  };
}

export async function listUserCommitments(
  supabase: SupabaseClient,
  userId: string
): Promise<PlannedCommitment[]> {
  const { data, error } = await supabase
    .from('user_commitments')
    .select('*')
    .eq('user_id', userId)
    .eq('active', true)
    .order('start_month', { ascending: true })
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return (data as RawCommitmentRow[]).map(mapCommitmentRow);
}

export interface UpsertCommitmentInput {
  title: string;
  direction?: CommitmentDirection;
  category?: CommitmentCategory;
  kind: CommitmentKind;
  amount: number;
  startMonth: string;
  dueDay?: number | null;
  totalInstallments?: number | null;
  endMonth?: string | null;
  counterparty?: string | null;
  notes?: string | null;
  paidMonths?: string[];
}

const VALID_CATEGORIES: CommitmentCategory[] = [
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
  'outro',
];

function sanitizeCommitmentInput(input: UpsertCommitmentInput) {
  const title = input.title?.trim().slice(0, 80);
  if (!title) {
    throw new Error('Informe um nome ou descrição para o compromisso.');
  }

  const direction: CommitmentDirection =
    input.direction === 'income' ? 'income' : 'expense';

  const category: CommitmentCategory =
    input.category && VALID_CATEGORIES.includes(input.category)
      ? input.category
      : direction === 'income'
        ? 'renda_extra'
        : 'pessoal';

  const validKinds: CommitmentKind[] = ['once', 'installment', 'recurring'];
  const kind: CommitmentKind = validKinds.includes(input.kind) ? input.kind : 'once';

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('O valor deve ser maior que zero.');
  }

  if (!/^\d{4}-\d{2}$/.test(input.startMonth ?? '')) {
    throw new Error('Selecione o mês inicial no formato AAAA-MM.');
  }

  const dueDay =
    typeof input.dueDay === 'number' &&
    Number.isInteger(input.dueDay) &&
    input.dueDay >= 1 &&
    input.dueDay <= 31
      ? input.dueDay
      : null;

  const totalInstallments =
    kind === 'installment'
      ? Math.max(2, Math.min(120, Math.round(Number(input.totalInstallments) || 2)))
      : null;

  const endMonth =
    kind === 'recurring' &&
    typeof input.endMonth === 'string' &&
    /^\d{4}-\d{2}$/.test(input.endMonth) &&
    input.endMonth >= input.startMonth
      ? input.endMonth
      : null;

  const counterparty =
    typeof input.counterparty === 'string' && input.counterparty.trim()
      ? input.counterparty.trim().slice(0, 60)
      : null;

  const notes =
    typeof input.notes === 'string' && input.notes.trim()
      ? input.notes.trim().slice(0, 200)
      : null;

  return {
    title,
    direction,
    category,
    kind,
    amount: Math.round((amount + Number.EPSILON) * 100) / 100,
    start_month: input.startMonth,
    due_day: dueDay,
    total_installments: totalInstallments,
    end_month: endMonth,
    counterparty,
    notes,
  };
}

export async function createUserCommitment(
  supabase: SupabaseClient,
  userId: string,
  input: UpsertCommitmentInput
): Promise<PlannedCommitment> {
  const sanitized = sanitizeCommitmentInput(input);
  const paidMonths = Array.isArray(input.paidMonths)
    ? input.paidMonths.filter((m) => /^\d{4}-\d{2}$/.test(m))
    : [];

  const { data, error } = await supabase
    .from('user_commitments')
    .insert({
      user_id: userId,
      ...sanitized,
      paid_months: paidMonths,
      active: true,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(
      `Não foi possível salvar o compromisso: ${error?.message ?? 'erro desconhecido'}`
    );
  }

  return mapCommitmentRow(data as RawCommitmentRow);
}

export async function updateUserCommitment(
  supabase: SupabaseClient,
  userId: string,
  commitmentId: string,
  input: UpsertCommitmentInput
): Promise<PlannedCommitment> {
  const sanitized = sanitizeCommitmentInput(input);

  const updatePayload: Record<string, unknown> = {
    ...sanitized,
    updated_at: new Date().toISOString(),
  };

  if (Array.isArray(input.paidMonths)) {
    updatePayload.paid_months = input.paidMonths.filter((m) =>
      /^\d{4}-\d{2}$/.test(m)
    );
  }

  const { data, error } = await supabase
    .from('user_commitments')
    .update(updatePayload)
    .eq('id', commitmentId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(
      `Não foi possível atualizar o compromisso: ${error?.message ?? 'não encontrado'}`
    );
  }

  return mapCommitmentRow(data as RawCommitmentRow);
}

export async function toggleCommitmentPaidMonth(
  supabase: SupabaseClient,
  userId: string,
  commitmentId: string,
  monthKey: string,
  explicitPaid?: boolean
): Promise<PlannedCommitment> {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    throw new Error('Mês inválido para atualização.');
  }

  const { data: currentRow, error: fetchError } = await supabase
    .from('user_commitments')
    .select('*')
    .eq('id', commitmentId)
    .eq('user_id', userId)
    .single();

  if (fetchError || !currentRow) {
    throw new Error('Compromisso não encontrado.');
  }

  const current = mapCommitmentRow(currentRow as RawCommitmentRow);
  const alreadyPaid = current.paidMonths.includes(monthKey);
  const shouldBePaid = explicitPaid !== undefined ? explicitPaid : !alreadyPaid;

  const nextPaidMonths = shouldBePaid
    ? Array.from(new Set([...current.paidMonths, monthKey])).sort()
    : current.paidMonths.filter((m) => m !== monthKey);

  const { data, error } = await supabase
    .from('user_commitments')
    .update({
      paid_months: nextPaidMonths,
      updated_at: new Date().toISOString(),
    })
    .eq('id', commitmentId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error('Não foi possível atualizar o status de pagamento.');
  }

  return mapCommitmentRow(data as RawCommitmentRow);
}

export async function deleteUserCommitment(
  supabase: SupabaseClient,
  userId: string,
  commitmentId: string
): Promise<void> {
  const { error } = await supabase
    .from('user_commitments')
    .delete()
    .eq('id', commitmentId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Não foi possível excluir o compromisso: ${error.message}`);
  }
}

// ============================================================================
// Pilar 2: Preferências & Carteira de Dólar
// ============================================================================

export async function getUserDollarPreferences(
  supabase: SupabaseClient,
  userId: string
): Promise<DollarUserPreferences> {
  const defaults: DollarUserPreferences = {
    targetVet: null,
    customSpreads: {},
    customIofTravel: null,
    customIofInvest: null,
    preferredPurpose: 'travel',
  };

  const { data, error } = await supabase
    .from('user_dollar_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return defaults;
  }

  const rawSpreads =
    data.custom_spreads && typeof data.custom_spreads === 'object'
      ? (data.custom_spreads as Record<string, unknown>)
      : {};

  const customSpreads: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawSpreads)) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0 && num <= 25) {
      customSpreads[k] = num;
    }
  }

  return {
    targetVet:
      data.target_vet !== null && data.target_vet !== undefined && Number(data.target_vet) > 0
        ? Number(data.target_vet)
        : null,
    customSpreads,
    customIofTravel:
      data.custom_iof_travel !== null && data.custom_iof_travel !== undefined
        ? Number(data.custom_iof_travel)
        : null,
    customIofInvest:
      data.custom_iof_invest !== null && data.custom_iof_invest !== undefined
        ? Number(data.custom_iof_invest)
        : null,
    preferredPurpose: data.preferred_purpose === 'invest' ? 'invest' : 'travel',
  };
}

export async function saveUserDollarPreferences(
  supabase: SupabaseClient,
  userId: string,
  partial: Partial<DollarUserPreferences>
): Promise<DollarUserPreferences> {
  const current = await getUserDollarPreferences(supabase, userId);

  const nextTargetVet =
    partial.targetVet === undefined
      ? current.targetVet
      : partial.targetVet !== null && Number.isFinite(partial.targetVet) && partial.targetVet > 0
        ? Math.round(partial.targetVet * 10000) / 10000
        : null;

  const nextSpreads: Record<string, number> = {
    ...current.customSpreads,
  };
  if (partial.customSpreads) {
    for (const [k, v] of Object.entries(partial.customSpreads)) {
      if (v === null || v === undefined || Number.isNaN(Number(v))) {
        delete nextSpreads[k];
      } else {
        const num = Number(v);
        if (num >= 0 && num <= 25) {
          nextSpreads[k] = Math.round(num * 100) / 100;
        }
      }
    }
  }

  const nextPurpose: DollarPurpose =
    partial.preferredPurpose === 'invest'
      ? 'invest'
      : partial.preferredPurpose === 'travel'
        ? 'travel'
        : current.preferredPurpose;

  const nextIofTravel =
    partial.customIofTravel === undefined
      ? current.customIofTravel
      : partial.customIofTravel !== null &&
          Number.isFinite(partial.customIofTravel) &&
          partial.customIofTravel >= 0 &&
          partial.customIofTravel <= 25
        ? Math.round(partial.customIofTravel * 100) / 100
        : null;

  const nextIofInvest =
    partial.customIofInvest === undefined
      ? current.customIofInvest
      : partial.customIofInvest !== null &&
          Number.isFinite(partial.customIofInvest) &&
          partial.customIofInvest >= 0 &&
          partial.customIofInvest <= 25
        ? Math.round(partial.customIofInvest * 100) / 100
        : null;

  const merged: DollarUserPreferences = {
    targetVet: nextTargetVet,
    customSpreads: nextSpreads,
    customIofTravel: nextIofTravel,
    customIofInvest: nextIofInvest,
    preferredPurpose: nextPurpose,
  };

  const { error } = await supabase.from('user_dollar_preferences').upsert(
    {
      user_id: userId,
      target_vet: merged.targetVet,
      custom_spreads: merged.customSpreads,
      custom_iof_travel: merged.customIofTravel,
      custom_iof_invest: merged.customIofInvest,
      preferred_purpose: merged.preferredPurpose,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(`Erro ao salvar preferências de dólar: ${error.message}`);
  }

  return merged;
}

interface RawDollarPurchaseRow {
  id: string;
  purchased_at: string;
  platform: string;
  usd_amount: number | string;
  brl_total: number | string;
  effective_rate: number | string;
  notes: string | null;
  created_at: string;
}

function mapDollarPurchaseRow(row: RawDollarPurchaseRow): DollarPurchaseEntry {
  return {
    id: row.id,
    purchasedAt: String(row.purchased_at).slice(0, 10),
    platform: row.platform,
    usdAmount: Number(row.usd_amount) || 0,
    brlTotal: Number(row.brl_total) || 0,
    effectiveRate: Number(row.effective_rate) || 0,
    notes: row.notes ?? null,
    createdAt: row.created_at,
  };
}

export async function listUserDollarPurchases(
  supabase: SupabaseClient,
  userId: string
): Promise<DollarPurchaseEntry[]> {
  const { data, error } = await supabase
    .from('user_dollar_purchases')
    .select('*')
    .eq('user_id', userId)
    .order('purchased_at', { ascending: false })
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return (data as RawDollarPurchaseRow[]).map(mapDollarPurchaseRow);
}

export async function createUserDollarPurchase(
  supabase: SupabaseClient,
  userId: string,
  input: {
    purchasedAt?: string;
    platform: string;
    usdAmount: number;
    brlTotal?: number;
    effectiveRate?: number;
    notes?: string | null;
  }
): Promise<DollarPurchaseEntry> {
  const platform = input.platform?.trim().slice(0, 50) || 'Conta Global';
  const usdAmount = Number(input.usdAmount);
  if (!Number.isFinite(usdAmount) || usdAmount <= 0) {
    throw new Error('Informe a quantidade de dólares comprada.');
  }

  let effectiveRate = Number(input.effectiveRate);
  let brlTotal = Number(input.brlTotal);

  if (Number.isFinite(brlTotal) && brlTotal > 0 && (!Number.isFinite(effectiveRate) || effectiveRate <= 0)) {
    effectiveRate = brlTotal / usdAmount;
  } else if (Number.isFinite(effectiveRate) && effectiveRate > 0 && (!Number.isFinite(brlTotal) || brlTotal <= 0)) {
    brlTotal = usdAmount * effectiveRate;
  }

  if (!Number.isFinite(brlTotal) || brlTotal <= 0 || !Number.isFinite(effectiveRate) || effectiveRate <= 0) {
    throw new Error('Informe o total pago em reais ou a cotação final (VET) da compra.');
  }

  const purchasedAt =
    typeof input.purchasedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.purchasedAt)
      ? input.purchasedAt
      : new Date().toISOString().slice(0, 10);

  const notes =
    typeof input.notes === 'string' && input.notes.trim()
      ? input.notes.trim().slice(0, 140)
      : null;

  const { data, error } = await supabase
    .from('user_dollar_purchases')
    .insert({
      user_id: userId,
      purchased_at: purchasedAt,
      platform,
      usd_amount: Math.round(usdAmount * 100) / 100,
      brl_total: Math.round(brlTotal * 100) / 100,
      effective_rate: Math.round(effectiveRate * 10000) / 10000,
      notes,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Erro ao registrar compra de dólar: ${error?.message ?? 'erro'}`);
  }

  return mapDollarPurchaseRow(data as RawDollarPurchaseRow);
}

export async function deleteUserDollarPurchase(
  supabase: SupabaseClient,
  userId: string,
  purchaseId: string
): Promise<void> {
  const { error } = await supabase
    .from('user_dollar_purchases')
    .delete()
    .eq('id', purchaseId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Erro ao remover registro de dólar: ${error.message}`);
  }
}
