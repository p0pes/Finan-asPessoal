'use client';

import React, { useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Circle,
  CreditCard,
  DollarSign,
  KeyRound,
  Link2,
  Pencil,
  PiggyBank,
  Plus,
  Sparkles,
} from 'lucide-react';
import { FutureInvoicesChart } from '@/components/FutureInvoicesChart';
import { InfoTooltip } from '@/components/InfoTooltip';
import {
  BANK_BADGE_COLORS,
  CARD_BAR_COLORS,
  COMMITMENT_CATEGORY_META,
} from '@/components/ui/constants';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  formatBRL,
  formatBRLRounded,
  formatFX,
  formatPct,
} from '@/lib/format';
import type {
  CreditCardSummary,
  DashboardPayload,
  DollarQuotePayload,
  DollarUserPreferences,
  NavTab,
  PluggyCredentialsStatus,
} from '@/types/finance';

interface OverviewTabProps {
  data: DashboardPayload;
  orderedCards: CreditCardSummary[];
  pluggyStatus: PluggyCredentialsStatus;
  dollarQuote: DollarQuotePayload | null;
  dollarPreferences: DollarUserPreferences;
  onNavigate: (tab: NavTab) => void;
  onSelectInvoiceMonth: (monthKey: string) => void;
  onSelectVault: (vaultId: string) => void;
  onAddNewVault: () => void;
  onOpenNewCommitment: () => void;
  onOpenOnboardingWizard: () => void;
  onQuickSaveIncome: (newIncome: number) => Promise<void>;
  onQuickToggleCommitmentPaid: (
    commitmentId: string,
    monthKey: string,
    nextPaid: boolean
  ) => Promise<void>;
}

export function OverviewTab({
  data,
  orderedCards,
  pluggyStatus,
  dollarQuote,
  dollarPreferences,
  onNavigate,
  onSelectInvoiceMonth,
  onSelectVault,
  onAddNewVault,
  onOpenNewCommitment,
  onOpenOnboardingWizard,
  onQuickSaveIncome,
  onQuickToggleCommitmentPaid,
}: OverviewTabProps) {
  const [includeCommitmentsInChart, setIncludeCommitmentsInChart] =
    useState(true);
  const [editingIncome, setEditingIncome] = useState(false);
  const [draftIncome, setDraftIncome] = useState(
    String(data.profile.monthlyIncome || '')
  );
  const [checklistDismissed, setChecklistDismissed] = useState(false);

  const xray = data.monthlyXray;
  const hasIncome = xray.totalInflow > 0;
  const denom = Math.max(
    1,
    xray.totalInflow,
    xray.cardInvoices +
      xray.plannedExpensesTotal +
      xray.cofrinhosContributionPlan
  );

  const pctCards = Math.min(100, Math.round((xray.cardInvoices / denom) * 100));
  const pctCommitments = Math.min(
    100,
    Math.round((xray.plannedExpensesTotal / denom) * 100)
  );
  const pctCofrinhos = Math.min(
    100,
    Math.round((xray.cofrinhosContributionPlan / denom) * 100)
  );
  const pctFree = Math.max(
    0,
    100 - Math.min(100, pctCards + pctCommitments + pctCofrinhos)
  );

  // Checklist de primeiros passos para novos usuários
  const checklistSteps = [
    {
      id: 'income',
      done: data.profile.monthlyIncome > 0,
      label: 'Informar sua renda mensal líquida',
      onClick: () => setEditingIncome(true),
    },
    {
      id: 'commitment',
      done: data.commitments.items.length > 0,
      label: 'Anotar uma conta fixa ou compromisso do mês',
      onClick: onOpenNewCommitment,
    },
    {
      id: 'vault',
      done: data.cofrinhos.totalBalance > 0 || data.cofrinhos.vaults.length > 1,
      label: 'Personalizar seu primeiro cofrinho / meta',
      onClick: () => onNavigate('cofrinhos'),
    },
    {
      id: 'banks',
      done: pluggyStatus.configured,
      label: 'Conectar bancos via Open Finance (opcional)',
      onClick: () => onNavigate('settings'),
    },
  ];
  const completedSteps = checklistSteps.filter((s) => s.done).length;

  const refCommitmentsMonth =
    data.commitments.months.find(
      (m) => m.monthKey === data.commitments.referenceMonthKey
    ) ?? data.commitments.months[0];

  const dollarTargetHit = Boolean(
    dollarQuote &&
      dollarPreferences.targetVet &&
      dollarQuote.commercialBid <= dollarPreferences.targetVet
  );

  return (
    <div className="mt-6 flex-1 flex flex-col gap-5">
      {/* Quick Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenNewCommitment}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-3.5 py-1.5 text-[12.5px] font-medium transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo compromisso
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dollar')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB09C] bg-[#FAF5EE] hover:bg-[#EFE4D6] text-[#4A3E3A] px-3.5 py-1.5 text-[12.5px] font-medium transition cursor-pointer"
          >
            <DollarSign className="h-3.5 w-3.5 text-[#710002]" />
            Comparar dólar hoje
          </button>
          <button
            type="button"
            onClick={onAddNewVault}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CECA] bg-[#FAF5EE] hover:bg-[#EFE4D6] text-[#4A3E3A] px-3.5 py-1.5 text-[12.5px] font-medium transition cursor-pointer"
          >
            <PiggyBank className="h-3.5 w-3.5 text-[#710002]" />
            Novo cofrinho
          </button>
        </div>

        {completedSteps < 4 && (
          <button
            type="button"
            onClick={onOpenOnboardingWizard}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#710002] hover:underline cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Assistente inicial ({completedSteps}/4)
          </button>
        )}
      </div>

      {/* Collapsible First-Steps Checklist for Friends & Family */}
      {completedSteps < 3 && !checklistDismissed && (
        <div className="rounded-[10px] border border-[#CFB09C] bg-[#FAF5EE] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-editorial text-[19px] font-medium text-[#261B1A]">
                Primeiros passos para deixar tudo redondo ({completedSteps} de 4)
              </h2>
              <p className="text-[12.5px] text-[#6D5F58]">
                Clique em qualquer item abaixo para configurar rapidinho:
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChecklistDismissed(true)}
              className="text-[12px] text-[#7D6E67] hover:text-[#261B1A] underline cursor-pointer"
            >
              Ocultar dica
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[12.5px]">
            {checklistSteps.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={st.onClick}
                className={`text-left rounded-lg border p-3 flex items-start gap-2.5 transition cursor-pointer ${
                  st.done
                    ? 'border-[#BFD1C2] bg-[#E3EFE6]/45 text-[#2E5238]'
                    : 'border-[#E6DDD4] bg-[#FDF9F3] hover:border-[#CFB09C] text-[#3A2D2B]'
                }`}
              >
                {st.done ? (
                  <CheckCircle2 className="h-4 w-4 text-[#2E5238] shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-4 w-4 text-[#8A7B73] shrink-0 mt-0.5" />
                )}
                <span className={st.done ? 'line-through opacity-80' : 'font-medium'}>
                  {st.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* HERO CARD: Raio-X do Seu Mês (Equação Visual) */}
      <div className="rounded-[12px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-[22px] font-medium text-[#261B1A]">
                Raio-X de {xray.fullMonthLabel}
              </h2>
              <InfoTooltip
                align="left"
                title="Como essa conta é feita?"
                text="Somamos sua renda mensal + entradas extras do mês, e descontamos as faturas de cartão, suas contas/compromissos planejados e o quanto você planeja guardar nos cofrinhos."
              />
            </div>
            <p className="text-[13px] text-[#6D5F58]">
              Para onde vai o seu dinheiro neste ciclo e quanto sobra livre sem surpresas:
            </p>
          </div>

          <div className="text-right tabular-nums">
            <div className="text-[11.5px] text-[#7D6E67]">
              Falta quitar / guardar neste ciclo
            </div>
            <div className="text-[16px] font-bold text-[#710002]">
              {formatBRL(xray.totalMonthlyCommittedRemaining)}
            </div>
          </div>
        </div>

        {/* Visual Equation Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums">
          {/* 1. Entradas */}
          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-3.5">
            <div className="flex items-center justify-between text-[12px] text-[#6D5F58]">
              <span>Renda + Extras</span>
              <button
                type="button"
                onClick={() => {
                  setDraftIncome(String(data.profile.monthlyIncome || ''));
                  setEditingIncome((v) => !v);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-[#710002] hover:underline cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                Editar
              </button>
            </div>

            {editingIncome ? (
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  type="number"
                  step="50"
                  min="0"
                  value={draftIncome}
                  onChange={(e) => setDraftIncome(e.target.value)}
                  className="w-full rounded border border-[#CFB09C] bg-[#FDFBF7] px-2 py-1 text-[13px]"
                  placeholder="Ex.: 3500"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await onQuickSaveIncome(Math.max(0, Number(draftIncome) || 0));
                    setEditingIncome(false);
                  }}
                  className="rounded bg-[#710002] text-[#FAF5EE] px-2 py-1 text-[11.5px] font-medium cursor-pointer"
                >
                  OK
                </button>
              </div>
            ) : (
              <>
                <div className="text-[20px] font-bold text-[#261B1A] mt-1">
                  {formatBRL(xray.totalInflow)}
                </div>
                <div className="text-[11px] text-[#7D6E67] mt-0.5">
                  {xray.extraIncome > 0
                    ? `Salário ${formatBRLRounded(xray.baseIncome)} + ${formatBRLRounded(xray.extraIncome)} extra`
                    : xray.baseIncome > 0
                      ? 'Renda líquida informada'
                      : 'Clique em Editar acima'}
                </div>
              </>
            )}
          </div>

          {/* 2. Cartões */}
          <div
            onClick={() => onNavigate('invoices')}
            className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] hover:border-[#CFB09C] p-3.5 cursor-pointer transition"
          >
            <div className="text-[12px] text-[#6D5F58]">− Cartões do Mês</div>
            <div className="text-[20px] font-bold text-[#261B1A] mt-1">
              {formatBRL(xray.cardInvoices)}
            </div>
            <div className="text-[11px] text-[#7D6E67] mt-0.5">
              {pluggyStatus.configured
                ? 'Faturas via Open Finance'
                : 'Bancos não conectados'}
            </div>
          </div>

          {/* 3. Contas & Compromissos */}
          <div
            onClick={() => onNavigate('commitments')}
            className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] hover:border-[#CFB09C] p-3.5 cursor-pointer transition"
          >
            <div className="text-[12px] text-[#6D5F58]">
              − Contas & Compromissos
            </div>
            <div className="text-[20px] font-bold text-[#261B1A] mt-1">
              {formatBRL(xray.plannedExpensesTotal)}
            </div>
            <div className="text-[11px] text-[#7D6E67] mt-0.5">
              {xray.plannedExpensesPaid > 0
                ? `Falta ${formatBRL(xray.plannedExpensesPending)} (${formatBRL(xray.plannedExpensesPaid)} pago)`
                : 'Boletos, fixos e acordos'}
            </div>
          </div>

          {/* 4. Cofrinhos */}
          <div
            onClick={() => onNavigate('cofrinhos')}
            className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] hover:border-[#CFB09C] p-3.5 cursor-pointer transition"
          >
            <div className="text-[12px] text-[#6D5F58]">
              − Guardar nos Cofrinhos
            </div>
            <div className="text-[20px] font-bold text-[#261B1A] mt-1">
              {formatBRL(xray.cofrinhosContributionPlan)}
            </div>
            <div className="text-[11px] text-[#7D6E67] mt-0.5">
              Meta mensal de aportes
            </div>
          </div>

          {/* 5. Sobra Livre */}
          <div
            className={`col-span-2 sm:col-span-1 rounded-lg border p-3.5 ${
              !hasIncome
                ? 'border-[#D8CECA] bg-[#F5ECE0]/70'
                : xray.projectedFreeCash >= 0
                  ? 'border-[#BFD1C2] bg-[#E3EFE6]/55'
                  : 'border-[#710002]/35 bg-[#710002]/5'
            }`}
          >
            <div className="text-[12px] font-medium text-[#4A3E3A]">
              = Sobra Livre no Mês
            </div>
            <div
              className={`text-[21px] font-bold mt-1 ${
                !hasIncome
                  ? 'text-[#5C4E48]'
                  : xray.projectedFreeCash >= 0
                    ? 'text-[#1F5733]'
                    : 'text-[#710002]'
              }`}
            >
              {hasIncome ? formatBRL(xray.projectedFreeCash) : 'Defina a renda'}
            </div>
            <div className="text-[11px] text-[#5C4E48] mt-0.5">
              {!hasIncome
                ? 'Informe sua renda para ver a sobra'
                : xray.projectedFreeCash >= 0
                  ? 'Livre para gastos do dia a dia'
                  : 'Atenção: contas acima da renda'}
            </div>
          </div>
        </div>

        {/* Stacked Allocation Bar */}
        {hasIncome && (
          <div className="mt-4">
            <div className="h-3 w-full rounded-full bg-[#ECE2D7] overflow-hidden flex">
              {pctCards > 0 && (
                <div
                  style={{ width: `${pctCards}%` }}
                  className="bg-[#710002] h-full"
                  title={`Cartões: ${pctCards}%`}
                />
              )}
              {pctCommitments > 0 && (
                <div
                  style={{ width: `${pctCommitments}%` }}
                  className="bg-[#4F6352] h-full"
                  title={`Contas & Compromissos: ${pctCommitments}%`}
                />
              )}
              {pctCofrinhos > 0 && (
                <div
                  style={{ width: `${pctCofrinhos}%` }}
                  className="bg-[#CFB09C] h-full"
                  title={`Cofrinhos: ${pctCofrinhos}%`}
                />
              )}
              {pctFree > 0 && (
                <div
                  style={{ width: `${pctFree}%` }}
                  className="bg-[#BFD1C2] h-full"
                  title={`Sobra Livre: ${pctFree}%`}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11.5px] text-[#5C4E48] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#710002]" />
                Cartões ({pctCards}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#4F6352]" />
                Contas & Compromissos ({pctCommitments}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#CFB09C]" />
                Cofrinhos ({pctCofrinhos}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#6E9E7A]" />
                Livre ({pctFree}%)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Saldo em Conta ou Convite Open Finance */}
        {pluggyStatus.configured ? (
          <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-5 py-4 flex flex-col justify-between min-h-[132px]">
            <div className="flex items-center gap-1.5 text-[13.5px] font-medium text-[#3A2D2B]">
              <span>Saldo em Conta</span>
              <InfoTooltip
                align="left"
                title="Dinheiro livre nas contas"
                text="Soma do saldo disponível hoje nas suas contas correntes conectadas."
              />
            </div>
            <div className="text-[28px] font-bold tracking-tight text-[#1F1514] tabular-nums my-1">
              {formatBRL(data.checkingTotal)}
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[#6D5F58] tabular-nums">
              {data.checkingAccounts.map((a) => (
                <span key={a.id}>
                  {a.bankLabel}:{' '}
                  <strong className="text-[#3A2D2B]">{formatBRL(a.balance)}</strong>
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div
            onClick={() => onNavigate('settings')}
            className="rounded-[10px] border border-dashed border-[#CFB09C] bg-[#FAF5EE] hover:border-[#710002] px-5 py-4 flex flex-col justify-between min-h-[132px] cursor-pointer transition"
          >
            <div className="flex items-center justify-between text-[13.5px] font-medium text-[#710002]">
              <span>Bancos Automáticos</span>
              <KeyRound className="h-4 w-4" />
            </div>
            <p className="text-[12.5px] text-[#5C4E48] leading-snug my-1">
              Opcional: conecte Nubank, Bradesco ou Mercado Pago para puxar saldos e faturas sozinho.
            </p>
            <span className="text-[12px] font-semibold text-[#710002] underline">
              Ver como conectar →
            </span>
          </div>
        )}

        {/* Card 2: Contas & Compromissos Pendentes */}
        <div
          onClick={() => onNavigate('commitments')}
          className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] hover:border-[#BFAEA8] transition px-5 py-4 flex flex-col justify-between min-h-[132px] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] font-medium text-[#3A2D2B]">
              Contas Fora do Cartão
            </span>
            <span className="rounded bg-[#EFE4D6] px-2 py-0.5 text-[11px] font-medium text-[#5C473C]">
              {data.commitments.pendingCountReferenceMonth} pend.
            </span>
          </div>
          <div className="text-[28px] font-bold tracking-tight text-[#1F1514] tabular-nums my-1">
            {formatBRL(data.commitments.referenceExpensesPending)}
          </div>
          <div className="flex items-center justify-between text-[12px] text-[#6D5F58]">
            <span>Falta pagar neste ciclo</span>
            <span className="underline decoration-[#CFB09C] text-[#5C473C]">
              Gerenciar →
            </span>
          </div>
        </div>

        {/* Card 3: Saldo em Cofrinhos */}
        <div
          onClick={() => onNavigate('cofrinhos')}
          className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] hover:border-[#BFAEA8] transition px-5 py-4 flex flex-col justify-between min-h-[132px] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] font-medium text-[#3A2D2B]">
              Guardado em Cofrinhos
            </span>
            <span className="rounded-full border border-[#D6B4A5] bg-[#F2E4DA] px-2 py-0.5 text-[11px] font-semibold text-[#710002] tabular-nums">
              {data.cofrinhos.weightedCdiPercentage}% CDI
            </span>
          </div>
          <div className="text-[28px] font-bold tracking-tight text-[#1F1514] tabular-nums my-1">
            {formatBRL(data.cofrinhos.totalBalance)}
          </div>
          <div className="flex items-center justify-between text-[12px] text-[#6D5F58] tabular-nums">
            <span>
              +{formatBRL(data.cofrinhos.totalEstimatedMonthlyYieldGross)}/mês via CDI
            </span>
            <span className="underline decoration-[#CFB09C] text-[#5C473C]">
              Simular →
            </span>
          </div>
        </div>

        {/* Card 4: Dólar Hoje */}
        <div
          onClick={() => onNavigate('dollar')}
          className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] hover:border-[#BFAEA8] transition px-5 py-4 flex flex-col justify-between min-h-[132px] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] font-medium text-[#3A2D2B]">
              Dólar Comercial Hoje
            </span>
            {dollarTargetHit ? (
              <span className="rounded-full bg-[#2E5238] text-[#FAF5EE] px-2 py-0.5 text-[10.5px] font-semibold">
                Meta atingida!
              </span>
            ) : dollarQuote ? (
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                  dollarQuote.dayChangePct <= 0
                    ? 'bg-[#E3EFE6] text-[#1F5733]'
                    : 'bg-[#710002]/10 text-[#710002]'
                }`}
              >
                {formatPct(dollarQuote.dayChangePct, 2, true)}
              </span>
            ) : null}
          </div>
          <div className="text-[28px] font-bold tracking-tight text-[#1F1514] tabular-nums my-1">
            {dollarQuote ? formatFX(dollarQuote.commercialBid, 3) : 'Ver cotação'}
          </div>
          <div className="flex items-center justify-between text-[12px] text-[#6D5F58]">
            <span>Wise, Nomad, Inter, XP...</span>
            <span className="underline decoration-[#CFB09C] text-[#5C473C]">
              Comparar →
            </span>
          </div>
        </div>
      </div>

      {/* Middle Row: 6-Month Chart (Cartões + Compromissos) & Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-6 py-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-editorial text-[21px] font-medium text-[#261B1A]">
                Compromissos dos Próximos 6 Meses
              </h2>
              <p className="text-[12.5px] text-[#7D6E67] mt-0.5">
                Visão combinada das suas faturas de cartão e contas planejadas mês a mês
              </p>
            </div>

            <div className="inline-flex rounded-md border border-[#D8CECA] bg-[#EFE4D6]/60 p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setIncludeCommitmentsInChart(true)}
                className={`rounded px-2.5 py-1 transition cursor-pointer ${
                  includeCommitmentsInChart
                    ? 'bg-[#FAF5EE] font-semibold text-[#710002]'
                    : 'text-[#5C4E48]'
                }`}
              >
                Cartões + Contas
              </button>
              <button
                type="button"
                onClick={() => setIncludeCommitmentsInChart(false)}
                className={`rounded px-2.5 py-1 transition cursor-pointer ${
                  !includeCommitmentsInChart
                    ? 'bg-[#FAF5EE] font-semibold text-[#710002]'
                    : 'text-[#5C4E48]'
                }`}
              >
                Só Cartões
              </button>
            </div>
          </div>

          {!pluggyStatus.configured && data.commitments.items.length === 0 ? (
            <EmptyState
              icon={CalendarCheck2}
              title="Seu gráfico mensal aparece aqui"
              description="Adicione sua primeira conta ou compromisso (ou conecte seus cartões) para enxergar o peso de cada um dos próximos meses."
              actionLabel="+ Adicionar compromisso"
              onAction={onOpenNewCommitment}
              secondaryLabel="Conectar bancos"
              onSecondaryAction={() => onNavigate('settings')}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#4F433E] mb-2">
                {pluggyStatus.configured && (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] bg-[#710002]" />
                      Bradesco
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] bg-[#CFB09C]" />
                      Nubank
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] bg-[#A4968F]" />
                      Mercado Pago
                    </span>
                  </>
                )}
                {includeCommitmentsInChart && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-[2px] bg-[#4F6352]" />
                    Contas & Compromissos
                  </span>
                )}
              </div>

              <FutureInvoicesChart
                data={data.futureInvoices.slice(0, 6)}
                height={285}
                includeCommitments={includeCommitmentsInChart}
                onSelectMonth={(mk) => {
                  onSelectInvoiceMonth(mk);
                  onNavigate(pluggyStatus.configured ? 'invoices' : 'commitments');
                }}
              />
            </>
          )}
        </div>

        {/* Side Panel: Upcoming Commitments OR Card Limits */}
        <div className="lg:col-span-4 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-6 py-5 flex flex-col justify-between">
          {orderedCards.length > 0 ? (
            <>
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-4">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-editorial text-[20px] font-medium text-[#261B1A]">
                      Limites dos Cartões
                    </h2>
                    <InfoTooltip
                      align="right"
                      title="Como o limite funciona"
                      text="Quando você parcela uma compra (ex.: R$ 300 em 3x), o banco segura os R$ 300 inteiros no limite e vai liberando conforme você paga cada fatura."
                    />
                  </div>
                  <span className="text-[12px] text-[#7D6E67] tabular-nums">
                    Livre {formatBRLRounded(data.totalAvailableLimit)}
                  </span>
                </div>

                <div className="space-y-4">
                  {orderedCards.map((card) => {
                    const barColor = CARD_BAR_COLORS[card.bank] ?? '#710002';
                    return (
                      <div key={card.id}>
                        <div className="flex items-baseline justify-between text-[13.5px] tabular-nums">
                          <span className="font-semibold text-[#261B1A]">
                            {card.bankLabel}
                          </span>
                          <span>
                            <strong className="font-semibold text-[#261B1A]">
                              {formatBRLRounded(card.usedLimit)}
                            </strong>{' '}
                            <span className="text-[#7D6E67]">
                              / {formatBRLRounded(card.creditLimit)}
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-[10px] w-full rounded-full bg-[#ECE2D7] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.max(3, card.utilizationPct)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11.5px] text-[#7D6E67] tabular-nums">
                          <span>Disponível {formatBRLRounded(card.availableLimit)}</span>
                          <span>{card.utilizationPct}% ocupado</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-[#E6DDD4] flex items-center justify-between text-[12.5px] text-[#5C4E48] tabular-nums">
                <span>Total nos cartões</span>
                <button
                  type="button"
                  onClick={() => onNavigate('cards')}
                  className="font-semibold text-[#710002] hover:underline cursor-pointer"
                >
                  Ver cartões →
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-editorial text-[20px] font-medium text-[#261B1A]">
                    Próximas Contas do Mês
                  </h2>
                  <CreditCard className="h-4 w-4 text-[#8A7B73]" />
                </div>

                {!refCommitmentsMonth ||
                refCommitmentsMonth.occurrences.length === 0 ? (
                  <p className="text-[13px] text-[#6D5F58] py-6">
                    Nenhuma conta cadastrada para {xray.fullMonthLabel}. Use o botão{' '}
                    <strong>+ Novo compromisso</strong> para começar.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EAE0D5] text-[13px]">
                    {refCommitmentsMonth.occurrences.slice(0, 5).map((occ) => (
                      <div
                        key={occ.occurrenceId}
                        className="py-2.5 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onQuickToggleCommitmentPaid(
                              occ.commitmentId,
                              occ.monthKey,
                              !occ.isPaid
                            )
                          }
                          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                        >
                          <span
                            className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 text-[10px] ${
                              occ.isPaid
                                ? 'bg-[#2E5238] border-[#2E5238] text-[#FAF5EE]'
                                : 'border-[#BFAEA8]'
                            }`}
                          >
                            {occ.isPaid ? '✓' : ''}
                          </span>
                          <span
                            className={`truncate ${
                              occ.isPaid ? 'line-through text-[#7D6E67]' : 'font-medium'
                            }`}
                          >
                            {occ.title}
                          </span>
                        </button>
                        <span className="font-semibold tabular-nums shrink-0">
                          {formatBRL(occ.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('commitments')}
                className="mt-4 text-[12.5px] font-semibold text-[#710002] hover:underline text-left cursor-pointer"
              >
                Abrir todas as contas & compromissos →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Area: Cofrinhos & Próximos Compromissos Rápidos */}
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-editorial text-[20px] font-medium text-[#261B1A]">
              Meus Cofrinhos & Metas
            </h2>
            <span className="rounded-full bg-[#EFE4D6] px-2.5 py-0.5 text-[11.5px] font-medium text-[#5C473C] tabular-nums">
              {data.cofrinhos.vaults.length}{' '}
              {data.cofrinhos.vaults.length === 1 ? 'objetivo' : 'objetivos'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onAddNewVault}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CFB09C] bg-[#EFE4D6]/70 hover:bg-[#E7D6C4] px-3 py-1.5 text-[12.5px] font-medium text-[#5C473C] transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#710002]" />
              Novo cofrinho
            </button>
            <button
              type="button"
              onClick={() => onNavigate('cofrinhos')}
              className="text-[12.5px] font-medium text-[#710002] hover:underline cursor-pointer"
            >
              Abrir simulador →
            </button>
          </div>
        </div>

        <div
          className={`grid gap-4 ${
            data.cofrinhos.vaults.length > 1
              ? 'grid-cols-1 xl:grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          {data.cofrinhos.vaults.map((vault) => (
            <div
              key={vault.id}
              onClick={() => {
                onSelectVault(vault.id);
                onNavigate('cofrinhos');
              }}
              className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] hover:border-[#CFB09C] p-4 cursor-pointer transition"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[15px] text-[#261B1A]">
                    {vault.name}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                      BANK_BADGE_COLORS[vault.bank]
                    }`}
                  >
                    {vault.bankLabel}
                  </span>
                  <span className="text-[11.5px] text-[#7D6E67] tabular-nums">
                    • {vault.cdiPercentage}% do CDI
                  </span>
                </div>

                <span className="text-[13px] font-medium text-[#3A2D2B] tabular-nums">
                  +{formatBRL(vault.estimatedMonthlyYieldGross)}/mês via CDI
                </span>
              </div>

              <div className="mt-3 h-[10px] w-full rounded-full bg-[#ECE2D7] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#710002] transition-all duration-500"
                  style={{
                    width: `${
                      vault.targetAmount > 0
                        ? Math.max(2, vault.progressPct)
                        : 100
                    }%`,
                  }}
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#5C4E48] tabular-nums">
                <span>
                  {vault.targetAmount > 0 ? (
                    <>
                      <strong className="font-semibold text-[#261B1A]">
                        {formatBRL(vault.currentBalance)}
                      </strong>{' '}
                      de {formatBRL(vault.targetAmount)} ({vault.progressPct}%)
                    </>
                  ) : (
                    <>
                      Guardado:{' '}
                      <strong className="font-semibold text-[#261B1A]">
                        {formatBRL(vault.currentBalance)}
                      </strong>{' '}
                      (reserva livre)
                    </>
                  )}
                </span>

                {vault.autoLinkBradescoCdb && (
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#7D6E67]">
                    <Link2 className="h-3 w-3 text-[#710002]" />
                    Sincronizado com extrato Bradesco
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Upcoming commitments strip when user ALSO has cards */}
      {orderedCards.length > 0 &&
        refCommitmentsMonth &&
        refCommitmentsMonth.occurrences.length > 0 && (
          <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-editorial text-[20px] font-medium text-[#261B1A]">
                Contas & Compromissos de {refCommitmentsMonth.fullMonthLabel}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('commitments')}
                className="text-[12.5px] font-medium text-[#710002] hover:underline cursor-pointer"
              >
                Ver todos →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-[13px]">
              {refCommitmentsMonth.occurrences.slice(0, 6).map((occ) => {
                const cat =
                  COMMITMENT_CATEGORY_META[occ.category] ??
                  COMMITMENT_CATEGORY_META.outro;
                return (
                  <div
                    key={occ.occurrenceId}
                    className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10.5px] font-medium ${cat.badgeClass}`}
                        >
                          {cat.label}
                        </span>
                        {occ.installmentLabel && (
                          <span className="text-[11px] text-[#7D6E67]">
                            {occ.installmentLabel}
                          </span>
                        )}
                      </div>
                      <div
                        className={`font-medium mt-1 truncate ${
                          occ.isPaid ? 'line-through text-[#7D6E67]' : 'text-[#261B1A]'
                        }`}
                      >
                        {occ.title}
                      </div>
                    </div>
                    <span className="font-bold text-[#710002] tabular-nums shrink-0">
                      {formatBRL(occ.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
    </div>
  );
}
