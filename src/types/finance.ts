export type BankKey = 'bradesco' | 'mercadopago' | 'nubank';
export type VaultInstitutionKey = BankKey | 'outro';

export type NavTab =
  | 'overview'
  | 'commitments'
  | 'invoices'
  | 'cards'
  | 'cofrinhos'
  | 'dollar'
  | 'statement'
  | 'settings';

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
  plannedExpenses: number;
  plannedExpensesPending: number;
  combinedTotal: number; // total (cartões) + plannedExpenses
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
  onboardingCompleted?: boolean;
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

// ============================================================================
// Pilar 1: Contas & Compromissos (Planejamento Mensal)
// ============================================================================

export type CommitmentDirection = 'expense' | 'income';

export type CommitmentCategory =
  | 'pessoal'
  | 'emprestimo'
  | 'moradia'
  | 'assinatura'
  | 'boleto'
  | 'saude'
  | 'transporte'
  | 'educacao'
  | 'lazer'
  | 'renda_extra'
  | 'outro';

export type CommitmentKind = 'once' | 'installment' | 'recurring';

export interface PlannedCommitment {
  id: string;
  title: string;
  direction: CommitmentDirection;
  category: CommitmentCategory;
  kind: CommitmentKind;
  amount: number;
  startMonth: string; // YYYY-MM
  dueDay: number | null;
  totalInstallments: number | null;
  endMonth: string | null; // YYYY-MM
  counterparty: string | null;
  notes: string | null;
  paidMonths: string[]; // YYYY-MM[]
  active: boolean;
  createdAt: string;
}

export interface MonthlyCommitmentOccurrence {
  occurrenceId: string;
  commitmentId: string;
  monthKey: string;
  title: string;
  direction: CommitmentDirection;
  category: CommitmentCategory;
  kind: CommitmentKind;
  amount: number;
  dueDay: number | null;
  installmentNumber?: number;
  totalInstallments?: number;
  installmentLabel?: string;
  totalCommitmentAmount?: number;
  counterparty: string | null;
  notes: string | null;
  isPaid: boolean;
}

export interface CommitmentMonthSummary {
  monthKey: string;
  monthLabel: string;
  fullMonthLabel: string;
  expensesTotal: number;
  expensesPending: number;
  expensesPaid: number;
  incomesTotal: number;
  incomesPending: number;
  incomesReceived: number;
  pendingCount: number;
  occurrences: MonthlyCommitmentOccurrence[];
}

export interface MonthlyCashflowXray {
  monthKey: string;
  fullMonthLabel: string;
  baseIncome: number;
  extraIncome: number;
  totalInflow: number;
  cardInvoices: number;
  plannedExpensesTotal: number;
  plannedExpensesPending: number;
  plannedExpensesPaid: number;
  cofrinhosContributionPlan: number;
  totalMonthlyCommittedRemaining: number; // faturas + compromissos pendentes + cofrinhos
  projectedFreeCash: number; // renda + extras - faturas - compromissos totais do mês - cofrinhos
}

// ============================================================================
// Pilar 2: Câmbio & Dólar (Cotação, Histórico, VET, Meta e Preço Médio)
// ============================================================================

export type DollarRangeKey = '1D' | '5D' | '15D' | '1M' | '3M' | '6M' | '1A';
export type DollarPurpose = 'travel' | 'invest';

export interface DollarHistoryPoint {
  timestamp: number;
  dateKey: string;
  label: string;
  fullLabel: string;
  bid: number;
  ask: number;
  high: number;
  low: number;
}

export interface DollarPeriodStats {
  min: number;
  max: number;
  avg: number;
  changePct: number;
  vsAvgPct: number;
  thermometer: 'below_avg' | 'near_avg' | 'above_avg';
  summaryText: string;
}

export interface DollarQuotePayload {
  commercialBid: number;
  commercialAsk: number;
  dayHigh: number;
  dayLow: number;
  dayChangeValue: number;
  dayChangePct: number;
  ptaxBid: number | null;
  ptaxAsk: number | null;
  asOf: string;
  source: 'awesomeapi' | 'frankfurter' | 'bcb' | 'fallback';
  range: DollarRangeKey;
  history: DollarHistoryPoint[];
  periodStats: DollarPeriodStats;
}

export interface DollarPlatformTier {
  id: string;
  label: string;
  spreadPct: number;
}

export interface DollarPlatformConfig {
  id: string;
  name: string;
  badge: string;
  category: 'global_account' | 'broker' | 'reference';
  defaultSpreadPct: number;
  fixedFeeBrl: number;
  supportsInvest: boolean;
  supportsTravel: boolean;
  forcedIofPct?: number;
  tiers?: DollarPlatformTier[];
  highlightNote: string;
  weekendWarning?: string;
}

export interface DollarUserPreferences {
  targetVet: number | null;
  customSpreads: Record<string, number>;
  customIofTravel: number | null;
  customIofInvest: number | null;
  preferredPurpose: DollarPurpose;
}

export interface DollarPurchaseEntry {
  id: string;
  purchasedAt: string; // YYYY-MM-DD
  platform: string;
  usdAmount: number;
  brlTotal: number;
  effectiveRate: number;
  notes: string | null;
  createdAt: string;
}

// ============================================================================
// Payload Consolidado do Painel
// ============================================================================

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
    onboardingCompleted: boolean;
  };
  commitments: {
    items: PlannedCommitment[];
    months: CommitmentMonthSummary[];
    referenceMonthKey: string;
    referenceMonthLabel: string;
    referenceExpensesTotal: number;
    referenceExpensesPending: number;
    referenceExpensesPaid: number;
    referenceIncomesTotal: number;
    recurringMonthlyExpenses: number;
    next12MonthsExpensesTotal: number;
    pendingCountReferenceMonth: number;
  };
  monthlyXray: MonthlyCashflowXray;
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
