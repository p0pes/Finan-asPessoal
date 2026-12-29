import type { BankKey } from '@/types/finance';

const API_BASE = 'https://api.pluggy.ai';

/**
 * Intervalo mínimo entre coletas ativas no banco (PATCH /items/{id}):
 * - Gargalo do Open Finance Brasil: 240 consultas/mês de transações recentes por CPF + banco.
 * - Mês de 31 dias: 240 - 31 (auto-sync diário da Pluggy) - 23 (margem ~10%) = 186 coletas/mês.
 * - 186 / 31 dias = 6 coletas/dia => 1 coleta a cada 4 horas.
 */
export const BANK_SYNC_INTERVAL_HOURS = 4;
export const BANK_SYNC_INTERVAL_MS = BANK_SYNC_INTERVAL_HOURS * 60 * 60 * 1000;
const PATCH_POLL_MAX_MS = 14_000;
const PATCH_POLL_STEP_MS = 2_500;

export interface PluggyUserCredentials {
  clientId: string;
  clientSecret: string;
  itemBradesco?: string | null;
  itemMercadoPago?: string | null;
  itemNubank?: string | null;
}

export interface RawPluggyAccount {
  id: string;
  type: 'BANK' | 'CREDIT';
  subtype: string;
  name: string;
  balance: number;
  bankData?: {
    automaticallyInvestedBalance?: number | null;
  } | null;
  creditData?: {
    creditLimit?: number | null;
    availableCreditLimit?: number | null;
    balanceCloseDate?: string | null;
    balanceDueDate?: string | null;
  } | null;
}

export interface RawPluggyBill {
  id: string;
  dueDate: string;
  totalAmount: number;
  minimumPaymentAmount?: number | null;
}

export interface RawPluggyTransaction {
  id: string;
  accountId: string;
  date: string;
  description: string;
  amount: number;
  type: 'DEBIT' | 'CREDIT';
  status: 'POSTED' | 'PENDING';
  category?: string | null;
  creditCardMetadata?: {
    installmentNumber?: number | null;
    totalInstallments?: number | null;
    totalAmount?: number | null;
    billId?: string | null;
    purchaseDate?: string | null;
  } | null;
}

export interface RawPluggyInvestment {
  id: string;
  name: string;
  type: string;
  subtype: string;
  balance: number;
  rate?: number | null;
  rateType?: string | null;
  status?: string | null;
}

export interface RawPluggyBankBundle {
  bank: BankKey;
  bankLabel: string;
  itemIdMasked: string;
  status: string;
  executionStatus: string;
  lastUpdatedAt: string | null;
  syncAttempt?: {
    status: 'triggered' | 'cooldown' | 'rejected' | 'not_stale' | 'updating' | 'skipped';
    httpStatus?: number;
    errorMessage?: string;
    nextAllowedAt?: string | null;
  };
  accounts: RawPluggyAccount[];
  billsByAccount: Record<string, RawPluggyBill[]>;
  transactionsByAccount: Record<string, RawPluggyTransaction[]>;
  investments: RawPluggyInvestment[];
}

export interface RawPluggySnapshot {
  banks: RawPluggyBankBundle[];
}

async function authenticate(clientId: string, clientSecret: string): Promise<string> {
  const res = await fetch(`${API_BASE}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, clientSecret }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Falha ao autenticar na Pluggy (${res.status}): ${txt}`);
  }
  const data = (await res.json()) as { apiKey: string };
  return data.apiKey;
}

async function pluggyGet<T>(endpointOrUrl: string, apiKey: string): Promise<T> {
  const url = endpointOrUrl.startsWith('http')
    ? endpointOrUrl
    : `${API_BASE}${endpointOrUrl}`;
  const res = await fetch(url, {
    headers: { 'X-API-KEY': apiKey },
    cache: 'no-store',
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Erro Pluggy ${res.status} em ${endpointOrUrl}: ${txt}`);
  }
  return res.json() as Promise<T>;
}

async function fetchAllTransactionsV2(
  accountId: string,
  apiKey: string,
  maxPages = 4
): Promise<RawPluggyTransaction[]> {
  const all: RawPluggyTransaction[] = [];
  let nextUrl: string | null = `/v2/transactions?accountId=${accountId}`;
  let page = 0;

  while (nextUrl && page < maxPages) {
    const res: { results?: RawPluggyTransaction[]; next?: string | null } =
      await pluggyGet(nextUrl, apiKey);
    if (res.results?.length) {
      all.push(...res.results);
    }
    nextUrl = res.next ?? null;
    page += 1;
  }

  return all;
}

async function pluggyPatchItem(
  itemId: string,
  apiKey: string
): Promise<{
  triggered: boolean;
  status?: string;
  httpStatus: number;
  errorMessage?: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/items/${itemId}`, {
      method: 'PATCH',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
      cache: 'no-store',
    });
    if (!res.ok) {
      let errorMessage = '';
      try {
        const errJson = (await res.json()) as {
          message?: string;
          codeDescription?: string;
        };
        errorMessage = errJson.message || errJson.codeDescription || '';
      } catch {
        errorMessage = await res.text().catch(() => '');
      }
      return {
        triggered: false,
        httpStatus: res.status,
        errorMessage: errorMessage.slice(0, 180),
      };
    }
    const data = (await res.json()) as { status?: string };
    return { triggered: true, status: data.status, httpStatus: res.status };
  } catch (err) {
    return {
      triggered: false,
      httpStatus: 0,
      errorMessage: err instanceof Error ? err.message : 'Erro de rede',
    };
  }
}

async function waitForItemFinishUpdating(
  itemId: string,
  apiKey: string
): Promise<{
  status?: string;
  executionStatus?: string;
  lastUpdatedAt?: string | null;
}> {
  const deadline = Date.now() + PATCH_POLL_MAX_MS;
  let latest: {
    status?: string;
    executionStatus?: string;
    lastUpdatedAt?: string | null;
  } = { status: 'UPDATING', executionStatus: 'IN_PROGRESS', lastUpdatedAt: null };

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, PATCH_POLL_STEP_MS));
    try {
      latest = await pluggyGet<{
        status?: string;
        executionStatus?: string;
        lastUpdatedAt?: string | null;
      }>(`/items/${itemId}`, apiKey);
      if (latest.status && latest.status !== 'UPDATING') {
        return latest;
      }
    } catch {
      break;
    }
  }

  return latest;
}

export interface FetchPluggyOptions {
  /**
   * Quando true, dispara PATCH /items/{id} automaticamente para bancos cuja
   * última atualização (lastUpdatedAt) já passou de BANK_SYNC_INTERVAL_MS (4h).
   */
  triggerBankSyncIfStale?: boolean;
}

export async function fetchPluggySnapshot(
  credentials: PluggyUserCredentials,
  options?: FetchPluggyOptions
): Promise<RawPluggySnapshot> {
  const clientId = credentials.clientId?.trim();
  const clientSecret = credentials.clientSecret?.trim();

  if (!clientId || !clientSecret) {
    throw new Error(
      'Configure seu Client ID e Client Secret da Pluggy na aba Configurações.'
    );
  }

  const configuredBanks: Array<{ bank: BankKey; bankLabel: string; itemId?: string | null }> = [
    { bank: 'bradesco', bankLabel: 'Bradesco', itemId: credentials.itemBradesco?.trim() },
    {
      bank: 'mercadopago',
      bankLabel: 'Mercado Pago',
      itemId: credentials.itemMercadoPago?.trim(),
    },
    { bank: 'nubank', bankLabel: 'Nubank', itemId: credentials.itemNubank?.trim() },
  ];

  const activeBanks = configuredBanks.filter(
    (b): b is { bank: BankKey; bankLabel: string; itemId: string } => Boolean(b.itemId)
  );

  if (activeBanks.length === 0) {
    return { banks: [] };
  }

  const apiKey = await authenticate(clientId, clientSecret);
  const shouldTriggerSync = options?.triggerBankSyncIfStale !== false;

  const bundles = await Promise.all(
    activeBanks.map(async ({ bank, bankLabel, itemId }): Promise<RawPluggyBankBundle> => {
      let item = await pluggyGet<{
        status?: string;
        executionStatus?: string;
        lastUpdatedAt?: string | null;
      }>(`/items/${itemId}`, apiKey).catch(() => ({
        status: 'UNKNOWN',
        executionStatus: 'UNKNOWN',
        lastUpdatedAt: null,
      }));

      let syncAttempt: RawPluggyBankBundle['syncAttempt'] = { status: 'skipped' };

      // Dispara atualização ativa no banco se já passou do intervalo seguro de 4h
      if (shouldTriggerSync) {
        if (item.status === 'UPDATING') {
          syncAttempt = { status: 'updating' };
        } else {
          const lastUpdateMs = item.lastUpdatedAt
            ? new Date(item.lastUpdatedAt).getTime()
            : 0;
          const elapsedMs =
            lastUpdateMs && !Number.isNaN(lastUpdateMs)
              ? Date.now() - lastUpdateMs
              : Infinity;
          const isStale = elapsedMs >= BANK_SYNC_INTERVAL_MS;

          if (!isStale) {
            syncAttempt = {
              status: 'cooldown',
              nextAllowedAt: new Date(lastUpdateMs + BANK_SYNC_INTERVAL_MS).toISOString(),
            };
          } else {
            const patched = await pluggyPatchItem(itemId, apiKey);
            if (patched.triggered) {
              syncAttempt = {
                status: 'triggered',
                httpStatus: patched.httpStatus,
                nextAllowedAt: new Date(Date.now() + BANK_SYNC_INTERVAL_MS).toISOString(),
              };
              item = await waitForItemFinishUpdating(itemId, apiKey);
            } else {
              syncAttempt = {
                status: 'rejected',
                httpStatus: patched.httpStatus,
                errorMessage: patched.errorMessage,
                nextAllowedAt:
                  lastUpdateMs && !Number.isNaN(lastUpdateMs)
                    ? new Date(lastUpdateMs + BANK_SYNC_INTERVAL_MS).toISOString()
                    : null,
              };
            }
          }
        }
      }

      const [accountsRes, investmentsRes] = await Promise.all([
        pluggyGet<{ results?: RawPluggyAccount[] }>(`/accounts?itemId=${itemId}`, apiKey),
        pluggyGet<{ results?: RawPluggyInvestment[] }>(
          `/investments?itemId=${itemId}`,
          apiKey
        ).catch(() => ({ results: [] })),
      ]);

      const accounts = accountsRes.results ?? [];
      const billsByAccount: Record<string, RawPluggyBill[]> = {};
      const transactionsByAccount: Record<string, RawPluggyTransaction[]> = {};

      await Promise.all(
        accounts.map(async (acc) => {
          const txsPromise = fetchAllTransactionsV2(acc.id, apiKey).catch(() => []);
          const billsPromise =
            acc.type === 'CREDIT'
              ? pluggyGet<{ results?: RawPluggyBill[] }>(
                  `/bills?accountId=${acc.id}`,
                  apiKey
                )
                  .then((r) => r.results ?? [])
                  .catch(() => [])
              : Promise.resolve([]);

          const [txs, bills] = await Promise.all([txsPromise, billsPromise]);
          transactionsByAccount[acc.id] = txs;
          if (acc.type === 'CREDIT') {
            billsByAccount[acc.id] = bills;
          }
        })
      );

      return {
        bank,
        bankLabel,
        itemIdMasked: `${itemId.slice(0, 8)}…${itemId.slice(-4)}`,
        status: item.status ?? 'UPDATED',
        executionStatus: item.executionStatus ?? 'SUCCESS',
        lastUpdatedAt: item.lastUpdatedAt ?? null,
        syncAttempt,
        accounts,
        billsByAccount,
        transactionsByAccount,
        investments: investmentsRes.results ?? [],
      };
    })
  );

  return { banks: bundles };
}
