export type BankKey = 'bradesco' | 'mercadopago' | 'nubank';
export type VaultInstitutionKey = BankKey | 'outro';

export interface BankAccountSummary {
  id: string;
  bank: BankKey;
  bankLabel: string;
  type: 'BANK' | 'CREDIT';
  subtype: string;
  name: string;
  balance: number;
  automaticallyInvestedBalance: number | null;
}

export interface BillSummary {
  id: string;
  dueDate: string;
  monthKey: string;
  totalAmount: number;
  minimumPaymentAmount: number | null;
}

export interface CreditCardSummary {
  id: string;
  bank: BankKey;
  bankLabel: string;
  name: string;
  usedLimit: number;
  creditLimit: number;
  availableLimit: number;
  utilizationPct: number;
  balanceDueDate: string | null;
  balanceCloseDate: string | null;
  bills: BillSummary[];
}

export interface TransactionItem {
  id: string;
  accountId: string;
  bank: BankKey;
  bankLabel: string;
  accountType: 'BANK' | 'CREDIT';
  date: string;
  description: string;
  amount: number;
  type: 'DEBIT' | 'CREDIT';
  status: 'POSTED' | 'PENDING';
  category: string | null;
  installmentNumber?: number;
  totalInstallments?: number;
  totalPurchaseAmount?: number;
  billId?: string | null;
  purchaseDate?: string | null;
}

export interface FutureInvoiceLineItem {
  id: string;
  bank: BankKey;
  bankLabel: string;
  description: string;
  amount: number;
  installmentLabel?: string;
  source: 'bill' | 'pending_api' | 'projected_app';
  date: string;
}

export interface FutureInvoiceMonth {
  monthKey: string;
  monthLabel: string;
  fullMonthLabel: string;
  bradesco: number;
  nubank: number;
  mercadopago: number;
  total: number;
  bradescoProjected: boolean;
  nubankProjected: boolean;
  mercadopagoProjected: boolean;
  isFullyProjected: boolean;
  items: FutureInvoiceLineItem[];
}

export interface InstallmentChainSummary {
  key: string;
  bank: BankKey;
  bankLabel: string;
  description: string;
  installmentAmount: number;
  totalPurchaseAmount: number;
  currentInstallment: number;
  totalInstallments: number;
  remainingInstallments: number;
  remainingAmount: number;
  lastMonthKey: string;
  source: 'pending_api' | 'projected_app';
}

export interface CofrinhoVault {
  id: string;
  name: string;
  bank: VaultInstitutionKey;
  bankLabel: string;
  baseBalance: number;
  baseDate: string;
  targetAmount: number;
  targetDate: string;
  cdiPercentage: number;
  monthlyContributionPlan: number;
  autoLinkBradescoCdb: boolean;
}

export interface AppProfileSettings {
  userName: string;
  monthlyIncome: number;
  vaults: CofrinhoVault[];
}

export interface CofrinhoMovement {
  id: string;
  date: string;
  description: string;
  amount: number;
  kind: 'aporte' | 'resgate' | 'rendimento';
  includedAfterBase: boolean;
}

export interface CofrinhoProjectionPoint {
  monthKey: string;
  monthLabel: string;
  balance: number;
  invested: number;
  yieldAccumulated: number;
}

export interface ComputedCofrinhoVault extends CofrinhoVault {
  currentBalance: number;
  autoDeltaAfterBase: number;
  estimatedMonthlyYieldGross: number;
  estimatedMonthlyYieldNet: number;
  progressPct: number;
  monthsToGoalEstimated: number | null;
  projectionSeries: CofrinhoProjectionPoint[];
}

export interface InvestmentItem {
  id: string;
  bank: BankKey;
  bankLabel: string;
  name: string;
  type: string;
  subtype: string;
  balance: number;
  rate: number | null;
  rateType: string | null;
}

export interface CdiRateInfo {
  annualRatePct: number;
  monthlyRatePct: number;
  dailyRatePct: number;
  asOfDate: string;
  source: 'bcb_live' | 'fallback';
}

export interface ConnectionStatusItem {
  bank: BankKey;
  bankLabel: string;
  itemIdMasked: string;
  status: string;
  executionStatus: string;
  lastUpdatedAt: string | null;
}

export interface PluggyCredentialsStatus {
  configured: boolean;
  clientIdMasked: string | null;
  hasClientSecret: boolean;
  banks: {
    bradesco: string | null;
    mercadopago: string | null;
    nubank: string | null;
  };
}

export interface UserAccountInfo {
  id: string;
  email: string;
}

export interface SyncNotice {
  kind: 'updated' | 'cooldown' | 'blocked' | 'info';
  message: string;
  nextBankSyncAt: string | null;
  remainingMs: number;
  triggeredBanks: string[];
  blockedReason?: string | null;
}

export interface DashboardPayload {
  syncedAt: string;
  fromCache: boolean;
  syncNotice?: SyncNotice;
  checkingTotal: number;
  checkingMonthlyDelta: number;
  checkingAccounts: BankAccountSummary[];
  creditCards: CreditCardSummary[];
  totalCreditLimit: number;
  totalUsedLimit: number;
  totalAvailableLimit: number;
  nextMonthInvoiceTotal: number;
  nextMonthLabel: string;
  nextDueInDays: number | null;
  nextDueBank: string | null;
  futureInvoices: FutureInvoiceMonth[];
  activeInstallments: InstallmentChainSummary[];
  profile: {
    userName: string;
    monthlyIncome: number;
  };
  cofrinhos: {
    vaults: ComputedCofrinhoVault[];
    totalBalance: number;
    totalTargetAmount: number;
    totalProgressPct: number;
    weightedCdiPercentage: number;
    totalEstimatedMonthlyYieldGross: number;
    totalEstimatedMonthlyYieldNet: number;
    totalMonthlyContributionPlan: number;
    combinedProjectionSeries: CofrinhoProjectionPoint[];
    bradescoDetectedNetHistory: number;
    bradescoMovements: CofrinhoMovement[];
  };
  nubankInvestments: InvestmentItem[];
  cdi: CdiRateInfo;
  transactions: TransactionItem[];
  connections: ConnectionStatusItem[];
}
