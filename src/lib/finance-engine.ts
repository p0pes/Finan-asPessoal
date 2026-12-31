import type {
  AppProfileSettings,
  BankAccountSummary,
  BankKey,
  BillSummary,
  CdiRateInfo,
  CofrinhoMovement,
  CofrinhoProjectionPoint,
  CommitmentMonthSummary,
  ComputedCofrinhoVault,
  CreditCardSummary,
  DashboardPayload,
  FutureInvoiceLineItem,
  FutureInvoiceMonth,
  InstallmentChainSummary,
  InvestmentItem,
  MonthlyCashflowXray,
  MonthlyCommitmentOccurrence,
  PlannedCommitment,
  TransactionItem,
} from '@/types/finance';
import type { RawPluggyBill, RawPluggySnapshot, RawPluggyTransaction } from '@/lib/pluggy';

const SHORT_MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const FULL_MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function addMonths(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const total = Number(yStr) * 12 + (Number(mStr) - 1) + delta;
  const newY = Math.floor(total / 12);
  const newM = (total % 12) + 1;
  return `${newY}-${String(newM).padStart(2, '0')}`;
}

export function monthDiff(fromKey: string, toKey: string): number {
  const [y1, m1] = fromKey.split('-').map(Number);
  const [y2, m2] = toKey.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

export function formatShortMonth(monthKey: string, includeYearIfDifferent?: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  const label = SHORT_MONTHS_PT[idx];
  if (includeYearIfDifferent && Number(yStr) !== includeYearIfDifferent) {
    return `${label}/${yStr.slice(2)}`;
  }
  return label;
}

export function formatFullMonth(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${FULL_MONTHS_PT[idx]} de ${yStr}`;
}

function cleanMerchantForGrouping(desc: string): string {
  return desc
    .replace(/\s+\d{1,2}\/\d{1,2}\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function chainGroupingKey(
  bank: BankKey,
  cleanName: string,
  totalInst: number,
  purchKey: string
): string {
  return `${bank}|${cleanName.slice(0, 16)}|${totalInst}|${purchKey}`;
}

function expandCommitmentForMonth(
  item: PlannedCommitment,
  monthKey: string
): MonthlyCommitmentOccurrence | null {
  if (!item.active) return null;

  const isPaid = item.paidMonths.includes(monthKey);

  if (item.kind === 'once') {
    if (item.startMonth !== monthKey) return null;
    return {
      occurrenceId: `${item.id}:${monthKey}`,
      commitmentId: item.id,
      monthKey,
      title: item.title,
      direction: item.direction,
      category: item.category,
      kind: item.kind,
      amount: round2(item.amount),
      dueDay: item.dueDay,
      counterparty: item.counterparty,
      notes: item.notes,
      isPaid,
    };
  }

  if (item.kind === 'installment') {
    const totalInst = Math.max(1, item.totalInstallments ?? 1);
    const offset = monthDiff(item.startMonth, monthKey);
    if (offset < 0 || offset >= totalInst) return null;
    const instNum = offset + 1;
    return {
      occurrenceId: `${item.id}:${monthKey}`,
      commitmentId: item.id,
      monthKey,
      title: item.title,
      direction: item.direction,
      category: item.category,
      kind: item.kind,
      amount: round2(item.amount),
      dueDay: item.dueDay,
      installmentNumber: instNum,
      totalInstallments: totalInst,
      installmentLabel: `${instNum}/${totalInst}`,
      totalCommitmentAmount: round2(item.amount * totalInst),
      counterparty: item.counterparty,
      notes: item.notes,
      isPaid,
    };
  }

  // recurring
  if (monthKey < item.startMonth) return null;
  if (item.endMonth && monthKey > item.endMonth) return null;

  return {
    occurrenceId: `${item.id}:${monthKey}`,
    commitmentId: item.id,
    monthKey,
    title: item.title,
    direction: item.direction,
    category: item.category,
    kind: item.kind,
    amount: round2(item.amount),
    dueDay: item.dueDay,
    counterparty: item.counterparty,
    notes: item.notes,
    isPaid,
  };
}

function buildCommitmentMonthSummary(
  monthKey: string,
  baseYear: number,
  commitments: PlannedCommitment[]
): CommitmentMonthSummary {
  const occurrences: MonthlyCommitmentOccurrence[] = [];

  for (const item of commitments) {
    const occ = expandCommitmentForMonth(item, monthKey);
    if (occ) {
      occurrences.push(occ);
    }
  }

  // Ordena: pendentes primeiro, depois por dia de vencimento, depois maior valor
  occurrences.sort((a, b) => {
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    const dayA = a.dueDay ?? 99;
    const dayB = b.dueDay ?? 99;
    if (dayA !== dayB) return dayA - dayB;
    return b.amount - a.amount;
  });

  let expensesTotal = 0;
  let expensesPending = 0;
  let expensesPaid = 0;
  let incomesTotal = 0;
  let incomesPending = 0;
  let incomesReceived = 0;
  let pendingCount = 0;

  for (const occ of occurrences) {
    if (occ.direction === 'expense') {
      expensesTotal += occ.amount;
      if (occ.isPaid) {
        expensesPaid += occ.amount;
      } else {
        expensesPending += occ.amount;
        pendingCount += 1;
      }
    } else {
      incomesTotal += occ.amount;
      if (occ.isPaid) {
        incomesReceived += occ.amount;
      } else {
        incomesPending += occ.amount;
      }
    }
  }

  return {
    monthKey,
    monthLabel: formatShortMonth(monthKey, baseYear),
    fullMonthLabel: formatFullMonth(monthKey),
    expensesTotal: round2(expensesTotal),
    expensesPending: round2(expensesPending),
    expensesPaid: round2(expensesPaid),
    incomesTotal: round2(incomesTotal),
    incomesPending: round2(incomesPending),
    incomesReceived: round2(incomesReceived),
    pendingCount,
    occurrences,
  };
}

export function buildDashboardPayload(params: {
  snapshot: RawPluggySnapshot;
  cdi: CdiRateInfo;
  settings: AppProfileSettings;
  commitments?: PlannedCommitment[];
  syncedAt: string;
  fromCache: boolean;
  now?: Date;
}): DashboardPayload {
  const { snapshot, cdi, settings, syncedAt, fromCache } = params;
  const commitments = params.commitments ?? [];
  const now = params.now ?? new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const currentMonthKey = todayIso.slice(0, 7);
  const currentDay = Number(todayIso.slice(8, 10));

  const checkingAccounts: BankAccountSummary[] = [];
  const creditCards: CreditCardSummary[] = [];
  const allTransactions: TransactionItem[] = [];
  const nubankInvestments: InvestmentItem[] = [];

  let startMonthKey = currentDay >= 15 ? addMonths(currentMonthKey, 1) : currentMonthKey;

  for (const bundle of snapshot.banks) {
    for (const inv of bundle.investments) {
      nubankInvestments.push({
        id: inv.id,
        bank: bundle.bank,
        bankLabel: bundle.bankLabel,
        name: inv.name,
        type: inv.type,
        subtype: inv.subtype,
        balance: round2(inv.balance ?? 0),
        rate: inv.rate ?? null,
        rateType: inv.rateType ?? null,
      });
    }

    for (const acc of bundle.accounts) {
      const rawTxs = bundle.transactionsByAccount[acc.id] ?? [];

      for (const tx of rawTxs) {
        const meta = tx.creditCardMetadata;
        const instNum = meta?.installmentNumber ?? undefined;
        const totalInst = meta?.totalInstallments ?? undefined;
        const totalPurchase =
          totalInst && totalInst > 1 ? round2(Math.abs(tx.amount) * totalInst) : undefined;

        allTransactions.push({
          id: tx.id,
          accountId: acc.id,
          bank: bundle.bank,
          bankLabel: bundle.bankLabel,
          accountType: acc.type,
          date: tx.date,
          description: tx.description,
          amount: round2(tx.amount),
          type: tx.type,
          status: tx.status,
          category: tx.category ?? null,
          installmentNumber: instNum,
          totalInstallments: totalInst,
          totalPurchaseAmount: totalPurchase,
          billId: meta?.billId ?? null,
          purchaseDate: meta?.purchaseDate ?? null,
        });
      }

      if (acc.type === 'BANK') {
        if (acc.subtype === 'CHECKING_ACCOUNT') {
          checkingAccounts.push({
            id: acc.id,
            bank: bundle.bank,
            bankLabel: bundle.bankLabel,
            type: acc.type,
            subtype: acc.subtype,
            name: acc.name,
            balance: round2(acc.balance ?? 0),
            automaticallyInvestedBalance:
              acc.bankData?.automaticallyInvestedBalance ?? null,
          });
        }
      } else if (acc.type === 'CREDIT') {
        const cd = acc.creditData ?? {};
        const creditLimit = round2(cd.creditLimit ?? 0);
        const availableLimit = round2(cd.availableCreditLimit ?? 0);
        const usedLimit = round2(
          acc.balance && acc.balance > 0
            ? acc.balance
            : Math.max(0, creditLimit - availableLimit)
        );
        const utilizationPct =
          creditLimit > 0 ? Math.min(100, Math.round((usedLimit / creditLimit) * 100)) : 0;

        const rawBills: RawPluggyBill[] = bundle.billsByAccount[acc.id] ?? [];
        const bills: BillSummary[] = rawBills
          .filter((b) => Boolean(b.dueDate))
          .map((b) => ({
            id: b.id,
            dueDate: b.dueDate.slice(0, 10),
            monthKey: b.dueDate.slice(0, 7),
            totalAmount: round2(Math.max(0, b.totalAmount ?? 0)),
            minimumPaymentAmount:
              typeof b.minimumPaymentAmount === 'number'
                ? round2(b.minimumPaymentAmount)
                : null,
          }))
          .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

        for (const b of bills) {
          if (b.dueDate >= todayIso && b.totalAmount > 0.01 && b.monthKey < startMonthKey) {
            startMonthKey = b.monthKey;
          }
        }

        creditCards.push({
          id: acc.id,
          bank: bundle.bank,
          bankLabel: bundle.bankLabel,
          name: acc.name,
          usedLimit,
          creditLimit,
          availableLimit,
          utilizationPct,
          balanceDueDate: cd.balanceDueDate ? cd.balanceDueDate.slice(0, 10) : null,
          balanceCloseDate: cd.balanceCloseDate ? cd.balanceCloseDate.slice(0, 10) : null,
          bills,
        });
      }
    }
  }

  // 12-month future invoices horizon
  const baseYear = Number(startMonthKey.split('-')[0]);
  const monthKeys: string[] = [];
  const monthBuckets = new Map<
    string,
    {
      items: FutureInvoiceLineItem[];
      hasProjectedByBank: Record<BankKey, boolean>;
      hasConfirmedBillByBank: Record<BankKey, boolean>;
    }
  >();

  for (let i = 0; i < 12; i++) {
    const mk = addMonths(startMonthKey, i);
    monthKeys.push(mk);
    monthBuckets.set(mk, {
      items: [],
      hasProjectedByBank: { bradesco: false, nubank: false, mercadopago: false },
      hasConfirmedBillByBank: { bradesco: false, nubank: false, mercadopago: false },
    });
  }

  // Horizon de compromissos: inclui mês calendário atual (caso startMonthKey seja mês seguinte) + 12 meses de faturas
  const commitmentMonthKeys: string[] = [];
  const earliestCommitmentMonth =
    currentMonthKey < startMonthKey ? currentMonthKey : startMonthKey;
  const latestCommitmentMonth = monthKeys[monthKeys.length - 1];
  const totalCommitmentMonths = monthDiff(earliestCommitmentMonth, latestCommitmentMonth) + 1;
  for (let i = 0; i < totalCommitmentMonths; i++) {
    commitmentMonthKeys.push(addMonths(earliestCommitmentMonth, i));
  }

  const commitmentMonths: CommitmentMonthSummary[] = commitmentMonthKeys.map((mk) =>
    buildCommitmentMonthSummary(mk, baseYear, commitments)
  );
  const commitmentByMonth = new Map<string, CommitmentMonthSummary>(
    commitmentMonths.map((cm) => [cm.monthKey, cm])
  );

  const activeInstallmentsMap = new Map<string, InstallmentChainSummary>();

  for (const bundle of snapshot.banks) {
    for (const acc of bundle.accounts) {
      if (acc.type !== 'CREDIT') continue;
      const card = creditCards.find((c) => c.id === acc.id);
      if (!card) continue;

      const rawTxs: RawPluggyTransaction[] = bundle.transactionsByAccount[acc.id] ?? [];
      const billById = new Map(card.bills.map((b) => [b.id, b]));

      const latestClosedBillMonth: string | null = card.bills[0]?.monthKey ?? null;
      let accountedCardDebt = 0;

      for (const bill of card.bills) {
        if (bill.monthKey >= startMonthKey && bill.totalAmount > 0.01) {
          const bucket = monthBuckets.get(bill.monthKey);
          if (bucket) {
            bucket.items.push({
              id: `bill-${bill.id}`,
              bank: bundle.bank,
              bankLabel: bundle.bankLabel,
              description: `Fatura fechada (${card.name})`,
              amount: bill.totalAmount,
              source: 'bill',
              date: bill.dueDate,
            });
            bucket.hasConfirmedBillByBank[bundle.bank] = true;
            accountedCardDebt += bill.totalAmount;
          }
        }
      }

      const firstOpenMonthKey = latestClosedBillMonth
        ? addMonths(latestClosedBillMonth, 1) > startMonthKey
          ? addMonths(latestClosedBillMonth, 1)
          : startMonthKey
        : startMonthKey;

      const pendingUnbilled = rawTxs.filter(
        (t) =>
          t.status === 'PENDING' &&
          !t.creditCardMetadata?.billId &&
          t.amount > 0
      );

      const pendingChains = new Map<string, RawPluggyTransaction[]>();
      const singlePending: RawPluggyTransaction[] = [];

      for (const tx of pendingUnbilled) {
        const totalInst = tx.creditCardMetadata?.totalInstallments ?? 1;
        const instNum = tx.creditCardMetadata?.installmentNumber ?? 1;
        if (totalInst > 1 && instNum >= 1) {
          const cleanName = cleanMerchantForGrouping(tx.description);
          const purchKey =
            tx.creditCardMetadata?.purchaseDate?.slice(0, 10) ?? tx.amount.toFixed(2);
          const chainKey = chainGroupingKey(bundle.bank, cleanName, totalInst, purchKey);
          const list = pendingChains.get(chainKey) ?? [];
          list.push(tx);
          pendingChains.set(chainKey, list);
        } else {
          singlePending.push(tx);
        }
      }

      for (const [chainKey, chainTxs] of pendingChains.entries()) {
        chainTxs.sort(
          (a, b) =>
            (a.creditCardMetadata?.installmentNumber ?? 1) -
            (b.creditCardMetadata?.installmentNumber ?? 1)
        );
        const firstTx = chainTxs[0];
        const minInst = firstTx.creditCardMetadata?.installmentNumber ?? 1;
        const totalInst = firstTx.creditCardMetadata?.totalInstallments ?? 1;
        let lastMk = firstOpenMonthKey;

        for (const tx of chainTxs) {
          const instNum = tx.creditCardMetadata?.installmentNumber ?? minInst;
          const offset = Math.max(0, instNum - minInst);
          const targetMonth = addMonths(firstOpenMonthKey, offset);
          lastMk = targetMonth;
          accountedCardDebt += round2(tx.amount);

          const bucket = monthBuckets.get(targetMonth);
          if (bucket) {
            bucket.items.push({
              id: tx.id,
              bank: bundle.bank,
              bankLabel: bundle.bankLabel,
              description: cleanMerchantForGrouping(firstTx.description),
              amount: round2(tx.amount),
              installmentLabel: `${instNum}/${totalInst}`,
              source: 'pending_api',
              date: tx.date.slice(0, 10),
            });
          }
        }

        const installmentAmount = round2(firstTx.amount);
        activeInstallmentsMap.set(chainKey, {
          key: chainKey,
          bank: bundle.bank,
          bankLabel: bundle.bankLabel,
          description: cleanMerchantForGrouping(firstTx.description),
          installmentAmount,
          totalPurchaseAmount: round2(installmentAmount * totalInst),
          currentInstallment: minInst,
          totalInstallments: totalInst,
          remainingInstallments: chainTxs.length,
          remainingAmount: round2(chainTxs.reduce((s, x) => s + x.amount, 0)),
          lastMonthKey: lastMk,
          source: 'pending_api',
        });
      }

      const dueDay = card.balanceDueDate
        ? Number(card.balanceDueDate.slice(8, 10))
        : card.bills[0]
          ? Number(card.bills[0].dueDate.slice(8, 10))
          : 10;

      for (const tx of singlePending) {
        const txMonth = tx.date.slice(0, 7);
        let targetMonth = dueDay <= 15 ? addMonths(txMonth, 1) : txMonth;
        if (targetMonth < firstOpenMonthKey) {
          targetMonth = firstOpenMonthKey;
        }
        accountedCardDebt += round2(tx.amount);

        const bucket = monthBuckets.get(targetMonth);
        if (bucket) {
          bucket.items.push({
            id: tx.id,
            bank: bundle.bank,
            bankLabel: bundle.bankLabel,
            description: tx.description,
            amount: round2(tx.amount),
            source: 'pending_api',
            date: tx.date.slice(0, 10),
          });
        }
      }

      const postedInstallments = rawTxs.filter(
        (t) =>
          t.status === 'POSTED' &&
          t.amount > 0 &&
          (t.creditCardMetadata?.totalInstallments ?? 1) > 1
      );

      const postedChains = new Map<string, RawPluggyTransaction[]>();
      for (const tx of postedInstallments) {
        const totalInst = tx.creditCardMetadata?.totalInstallments ?? 1;
        const cleanName = cleanMerchantForGrouping(tx.description);
        const purchKey =
          tx.creditCardMetadata?.purchaseDate?.slice(0, 10) ?? tx.amount.toFixed(2);
        const chainKey = chainGroupingKey(bundle.bank, cleanName, totalInst, purchKey);
        if (pendingChains.has(chainKey)) continue;
        const list = postedChains.get(chainKey) ?? [];
        list.push(tx);
        postedChains.set(chainKey, list);
      }

      for (const [chainKey, chainTxs] of postedChains.entries()) {
        chainTxs.sort(
          (a, b) =>
            (b.creditCardMetadata?.installmentNumber ?? 1) -
            (a.creditCardMetadata?.installmentNumber ?? 1)
        );
        const latestTx = chainTxs[0];
        const latestInst = latestTx.creditCardMetadata?.installmentNumber ?? 1;
        const totalInst = latestTx.creditCardMetadata?.totalInstallments ?? 1;
        if (latestInst >= totalInst) continue;

        const linkedBill = latestTx.creditCardMetadata?.billId
          ? billById.get(latestTx.creditCardMetadata.billId)
          : undefined;
        const baseBillMonth = linkedBill
          ? linkedBill.monthKey
          : dueDay <= 15
            ? addMonths(latestTx.date.slice(0, 7), 1)
            : latestTx.date.slice(0, 7);

        let projectedCount = 0;
        let projectedSum = 0;
        let firstFutureInst: number | null = null;
        let lastMk = firstOpenMonthKey;

        for (let k = latestInst + 1; k <= totalInst; k++) {
          const targetMonth = addMonths(baseBillMonth, k - latestInst);
          if (targetMonth < firstOpenMonthKey) continue;

          if (firstFutureInst === null) firstFutureInst = k;
          projectedCount += 1;
          projectedSum += round2(latestTx.amount);
          accountedCardDebt += round2(latestTx.amount);
          lastMk = targetMonth;

          const bucket = monthBuckets.get(targetMonth);
          if (bucket) {
            bucket.items.push({
              id: `proj-${latestTx.id}-${k}`,
              bank: bundle.bank,
              bankLabel: bundle.bankLabel,
              description: cleanMerchantForGrouping(latestTx.description),
              amount: round2(latestTx.amount),
              installmentLabel: `${k}/${totalInst}`,
              source: 'projected_app',
              date: `${targetMonth}-01`,
            });
            bucket.hasProjectedByBank[bundle.bank] = true;
          }
        }

        if (projectedCount > 0 && firstFutureInst !== null) {
          const instAmt = round2(latestTx.amount);
          activeInstallmentsMap.set(chainKey, {
            key: chainKey,
            bank: bundle.bank,
            bankLabel: bundle.bankLabel,
            description: cleanMerchantForGrouping(latestTx.description),
            installmentAmount: instAmt,
            totalPurchaseAmount: round2(instAmt * totalInst),
            currentInstallment: firstFutureInst,
            totalInstallments: totalInst,
            remainingInstallments: projectedCount,
            remainingAmount: round2(projectedSum),
            lastMonthKey: lastMk,
            source: 'projected_app',
          });
        }
      }

      const residual = round2(card.usedLimit - accountedCardDebt);
      if (residual > 0.5) {
        const bucket = monthBuckets.get(firstOpenMonthKey);
        if (bucket) {
          bucket.items.push({
            id: `residual-${card.id}-${firstOpenMonthKey}`,
            bank: bundle.bank,
            bankLabel: bundle.bankLabel,
            description: `Compras recentes ainda não fechadas (${card.name})`,
            amount: residual,
            source: 'projected_app',
            date: `${firstOpenMonthKey}-01`,
          });
          bucket.hasProjectedByBank[bundle.bank] = true;
        }
      }
    }
  }

  const futureInvoices: FutureInvoiceMonth[] = monthKeys.map((mk, idx) => {
    const bucket = monthBuckets.get(mk)!;
    const sumFor = (b: BankKey) =>
      round2(
        bucket.items
          .filter((i) => i.bank === b)
          .reduce((acc, item) => acc + item.amount, 0)
      );

    const bradesco = sumFor('bradesco');
    const nubank = sumFor('nubank');
    const mercadopago = sumFor('mercadopago');
    const total = round2(bradesco + nubank + mercadopago);
    const cm = commitmentByMonth.get(mk);
    const plannedExpenses = cm?.expensesTotal ?? 0;
    const plannedExpensesPending = cm?.expensesPending ?? 0;
    const combinedTotal = round2(total + plannedExpenses);
    const isLongHorizon = idx >= 3;

    return {
      monthKey: mk,
      monthLabel: formatShortMonth(mk, baseYear),
      fullMonthLabel: formatFullMonth(mk),
      bradesco,
      nubank,
      mercadopago,
      total,
      plannedExpenses,
      plannedExpensesPending,
      combinedTotal,
      bradescoProjected: bucket.hasProjectedByBank.bradesco || isLongHorizon,
      nubankProjected: bucket.hasProjectedByBank.nubank || isLongHorizon,
      mercadopagoProjected: bucket.hasProjectedByBank.mercadopago || isLongHorizon,
      isFullyProjected: isLongHorizon,
      items: bucket.items.sort((a, b) => b.amount - a.amount),
    };
  });

  const checkingTotal = round2(
    checkingAccounts.reduce((sum, a) => sum + a.balance, 0)
  );

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400 * 1000)
    .toISOString()
    .slice(0, 10);
  const checkingMonthlyDelta = round2(
    allTransactions
      .filter((t) => t.accountType === 'BANK' && t.date.slice(0, 10) >= thirtyDaysAgo)
      .reduce((sum, t) => sum + t.amount, 0)
  );

  const nextMonth = futureInvoices[0];
  const nextMonthInvoiceTotal = nextMonth ? nextMonth.total : 0;
  const nextMonthLabel = nextMonth ? nextMonth.fullMonthLabel : formatFullMonth(startMonthKey);

  let nextDueInDays: number | null = null;
  let nextDueBank: string | null = null;

  for (const card of creditCards) {
    let candidateDate = card.balanceDueDate;
    if (!candidateDate || candidateDate < todayIso) {
      const dueDayStr = (card.balanceDueDate ?? card.bills[0]?.dueDate ?? '2027-01-05').slice(
        8,
        10
      );
      candidateDate = `${startMonthKey}-${dueDayStr}`;
    }
    const diffMs =
      new Date(`${candidateDate}T12:00:00Z`).getTime() -
      new Date(`${todayIso}T12:00:00Z`).getTime();
    const days = Math.max(0, Math.round(diffMs / 86400000));
    if (nextDueInDays === null || days < nextDueInDays) {
      nextDueInDays = days;
      nextDueBank = card.bankLabel;
    }
  }

  // Bradesco CDB movements detection (shared for Bradesco-linked cofrinhos)
  const bradescoCheckingTxs = allTransactions
    .filter((t) => t.bank === 'bradesco' && t.accountType === 'BANK')
    .sort((a, b) => b.date.localeCompare(a.date));

  const primaryBradescoBaseDate =
    settings.vaults.find((v) => v.autoLinkBradescoCdb)?.baseDate ?? '2026-12-28';

  const bradescoMovements: CofrinhoMovement[] = [];
  for (const tx of bradescoCheckingTxs) {
    const desc = tx.description ?? '';
    const txDate = tx.date.slice(0, 10);
    const includedAfterBase = txDate > primaryBradescoBaseDate;

    if (/aplicacao\s+cdb/i.test(desc)) {
      bradescoMovements.push({
        id: tx.id,
        date: txDate,
        description: desc,
        amount: round2(Math.abs(tx.amount)),
        kind: 'aporte',
        includedAfterBase,
      });
    } else if (/resg\/vencto\s+cdb/i.test(desc)) {
      bradescoMovements.push({
        id: tx.id,
        date: txDate,
        description: desc,
        amount: -round2(Math.abs(tx.amount)),
        kind: 'resgate',
        includedAfterBase,
      });
    } else if (/rentab\.invest/i.test(desc)) {
      bradescoMovements.push({
        id: tx.id,
        date: txDate,
        description: desc,
        amount: round2(Math.abs(tx.amount)),
        kind: 'rendimento',
        includedAfterBase,
      });
    }
  }

  const bradescoDetectedNetHistory = round2(
    bradescoMovements
      .filter((m) => m.kind !== 'rendimento')
      .reduce((sum, m) => sum + m.amount, 0)
  );

  // Compute each Cofrinho Vault independently
  const computedVaults: ComputedCofrinhoVault[] = settings.vaults.map((vault) => {
    const autoDeltaAfterBase = vault.autoLinkBradescoCdb
      ? round2(
          bradescoMovements
            .filter((m) => m.date > vault.baseDate && m.kind !== 'rendimento')
            .reduce((sum, m) => sum + m.amount, 0)
        )
      : 0;

    const currentBalance = round2(Math.max(0, vault.baseBalance + autoDeltaAfterBase));
    const effectiveMonthlyRate =
      (cdi.monthlyRatePct / 100) * (vault.cdiPercentage / 100);
    const estimatedMonthlyYieldGross = round2(currentBalance * effectiveMonthlyRate);
    const estimatedMonthlyYieldNet = round2(estimatedMonthlyYieldGross * (1 - 0.175));

    const progressPct =
      vault.targetAmount > 0
        ? Math.min(100, Math.round((currentBalance / vault.targetAmount) * 100))
        : 0;

    const projectionHorizon = 12;
    const projectionSeries: CofrinhoProjectionPoint[] = [];
    let runningBalance = currentBalance;
    let runningInvested = currentBalance;
    let runningYield = 0;
    let monthsToGoalEstimated: number | null =
      vault.targetAmount > 0 && currentBalance >= vault.targetAmount ? 0 : null;

    for (let i = 0; i < 36; i++) {
      const mk = addMonths(startMonthKey, i);
      if (i > 0) {
        const monthYield = runningBalance * effectiveMonthlyRate * (1 - 0.175);
        runningYield += monthYield;
        runningInvested += vault.monthlyContributionPlan;
        runningBalance = runningBalance + monthYield + vault.monthlyContributionPlan;
      }
      if (
        vault.targetAmount > 0 &&
        monthsToGoalEstimated === null &&
        runningBalance >= vault.targetAmount
      ) {
        monthsToGoalEstimated = i;
      }
      if (i < projectionHorizon) {
        projectionSeries.push({
          monthKey: mk,
          monthLabel: formatShortMonth(mk, baseYear),
          balance: round2(runningBalance),
          invested: round2(runningInvested),
          yieldAccumulated: round2(runningYield),
        });
      }
    }

    return {
      ...vault,
      currentBalance,
      autoDeltaAfterBase,
      estimatedMonthlyYieldGross,
      estimatedMonthlyYieldNet,
      progressPct,
      monthsToGoalEstimated,
      projectionSeries,
    };
  });

  // Aggregate across all Cofrinhos
  const totalCofrinhosBalance = round2(
    computedVaults.reduce((s, v) => s + v.currentBalance, 0)
  );
  const totalTargetAmount = round2(
    computedVaults.reduce((s, v) => s + v.targetAmount, 0)
  );
  const totalProgressPct =
    totalTargetAmount > 0
      ? Math.min(100, Math.round((totalCofrinhosBalance / totalTargetAmount) * 100))
      : 0;
  const weightedCdiPercentage =
    totalCofrinhosBalance > 0
      ? Math.round(
          computedVaults.reduce(
            (s, v) => s + v.currentBalance * v.cdiPercentage,
            0
          ) / totalCofrinhosBalance
        )
      : computedVaults[0]?.cdiPercentage ?? 100;

  const totalEstimatedMonthlyYieldGross = round2(
    computedVaults.reduce((s, v) => s + v.estimatedMonthlyYieldGross, 0)
  );
  const totalEstimatedMonthlyYieldNet = round2(
    computedVaults.reduce((s, v) => s + v.estimatedMonthlyYieldNet, 0)
  );
  const totalMonthlyContributionPlan = round2(
    computedVaults.reduce((s, v) => s + v.monthlyContributionPlan, 0)
  );

  const combinedProjectionSeries: CofrinhoProjectionPoint[] = Array.from(
    { length: 12 },
    (_, idx) => {
      const mk = addMonths(startMonthKey, idx);
      return {
        monthKey: mk,
        monthLabel: formatShortMonth(mk, baseYear),
        balance: round2(
          computedVaults.reduce(
            (s, v) => s + (v.projectionSeries[idx]?.balance ?? 0),
            0
          )
        ),
        invested: round2(
          computedVaults.reduce(
            (s, v) => s + (v.projectionSeries[idx]?.invested ?? 0),
            0
          )
        ),
        yieldAccumulated: round2(
          computedVaults.reduce(
            (s, v) => s + (v.projectionSeries[idx]?.yieldAccumulated ?? 0),
            0
          )
        ),
      };
    }
  );

  const totalCreditLimit = round2(
    creditCards.reduce((s, c) => s + c.creditLimit, 0)
  );
  const totalUsedLimit = round2(creditCards.reduce((s, c) => s + c.usedLimit, 0));
  const totalAvailableLimit = round2(
    creditCards.reduce((s, c) => s + c.availableLimit, 0)
  );

  // Compromissos & Raio-X do Mês de referência (ciclo principal de faturas)
  const referenceMonthKey = startMonthKey;
  const refCommitmentSummary =
    commitmentByMonth.get(referenceMonthKey) ??
    buildCommitmentMonthSummary(referenceMonthKey, baseYear, commitments);

  const recurringMonthlyExpenses = round2(
    commitments
      .filter((c) => c.active && c.direction === 'expense' && c.kind === 'recurring')
      .reduce((s, c) => s + c.amount, 0)
  );

  const next12MonthsExpensesTotal = round2(
    monthKeys.reduce(
      (s, mk) => s + (commitmentByMonth.get(mk)?.expensesTotal ?? 0),
      0
    )
  );

  const baseIncome = round2(settings.monthlyIncome);
  const extraIncome = refCommitmentSummary.incomesTotal;
  const totalInflow = round2(baseIncome + extraIncome);
  const totalMonthlyCommittedRemaining = round2(
    nextMonthInvoiceTotal +
      refCommitmentSummary.expensesPending +
      totalMonthlyContributionPlan
  );
  const projectedFreeCash = round2(
    totalInflow -
      nextMonthInvoiceTotal -
      refCommitmentSummary.expensesTotal -
      totalMonthlyContributionPlan
  );

  const monthlyXray: MonthlyCashflowXray = {
    monthKey: referenceMonthKey,
    fullMonthLabel: formatFullMonth(referenceMonthKey),
    baseIncome,
    extraIncome,
    totalInflow,
    cardInvoices: nextMonthInvoiceTotal,
    plannedExpensesTotal: refCommitmentSummary.expensesTotal,
    plannedExpensesPending: refCommitmentSummary.expensesPending,
    plannedExpensesPaid: refCommitmentSummary.expensesPaid,
    cofrinhosContributionPlan: totalMonthlyContributionPlan,
    totalMonthlyCommittedRemaining,
    projectedFreeCash,
  };

  return {
    syncedAt,
    fromCache,
    checkingTotal,
    checkingMonthlyDelta,
    checkingAccounts,
    creditCards,
    totalCreditLimit,
    totalUsedLimit,
    totalAvailableLimit,
    nextMonthInvoiceTotal,
    nextMonthLabel,
    nextDueInDays,
    nextDueBank,
    futureInvoices,
    activeInstallments: Array.from(activeInstallmentsMap.values()).sort(
      (a, b) => b.remainingAmount - a.remainingAmount
    ),
    profile: {
      userName: settings.userName,
      monthlyIncome: settings.monthlyIncome,
      onboardingCompleted: Boolean(settings.onboardingCompleted),
    },
    commitments: {
      items: commitments,
      months: commitmentMonths,
      referenceMonthKey,
      referenceMonthLabel: formatFullMonth(referenceMonthKey),
      referenceExpensesTotal: refCommitmentSummary.expensesTotal,
      referenceExpensesPending: refCommitmentSummary.expensesPending,
      referenceExpensesPaid: refCommitmentSummary.expensesPaid,
      referenceIncomesTotal: refCommitmentSummary.incomesTotal,
      recurringMonthlyExpenses,
      next12MonthsExpensesTotal,
      pendingCountReferenceMonth: refCommitmentSummary.pendingCount,
    },
    monthlyXray,
    cofrinhos: {
      vaults: computedVaults,
      totalBalance: totalCofrinhosBalance,
      totalTargetAmount,
      totalProgressPct,
      weightedCdiPercentage,
      totalEstimatedMonthlyYieldGross,
      totalEstimatedMonthlyYieldNet,
      totalMonthlyContributionPlan,
      combinedProjectionSeries,
      bradescoDetectedNetHistory,
      bradescoMovements,
    },
    nubankInvestments: nubankInvestments.sort((a, b) => b.balance - a.balance),
    cdi,
    transactions: allTransactions.sort((a, b) => b.date.localeCompare(a.date)),
    connections: snapshot.banks.map((b) => ({
      bank: b.bank,
      bankLabel: b.bankLabel,
      itemIdMasked: b.itemIdMasked,
      status: b.status,
      executionStatus: b.executionStatus,
      lastUpdatedAt: b.lastUpdatedAt,
    })),
  };
}
