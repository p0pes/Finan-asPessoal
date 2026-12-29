import type { BankKey } from '@/types/finance';

const API_BASE = 'https://api.pluggy.ai';

/**
 * Cooldown local de leitura da API da Pluggy quando o usuário clica em "Sincronizado".
 * Observação: no plano gratuito Meu Pluggy (meu.pluggy.ai), o endpoint PATCH /items/{id}
 * retorna HTTP 400 ("MeuPluggy item cant be updated"), portanto novas coletas no banco
 * acontecem apenas pelo ciclo diário da própria Pluggy ou clicando em atualizar no portal.
 */
export const MANUAL_READ_COOLDOWN_MS = 60 * 1000;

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

export async function fetchPluggySnapshot(
  credentials: PluggyUserCredentials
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

  const bundles = await Promise.all(
    activeBanks.map(async ({ bank, bankLabel, itemId }): Promise<RawPluggyBankBundle> => {
      const [item, accountsRes, investmentsRes] = await Promise.all([
        pluggyGet<{
          status?: string;
          executionStatus?: string;
          lastUpdatedAt?: string | null;
        }>(`/items/${itemId}`, apiKey).catch(() => ({
          status: 'UNKNOWN',
          executionStatus: 'UNKNOWN',
          lastUpdatedAt: null,
        })),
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
        accounts,
        billsByAccount,
        transactionsByAccount,
        investments: investmentsRes.results ?? [],
      };
    })
  );

  return { banks: bundles };
}
