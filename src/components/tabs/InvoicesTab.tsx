'use client';

import React, { useMemo, useState } from 'react';
import { CalendarCheck2, Receipt } from 'lucide-react';
import { FutureInvoicesChart } from '@/components/FutureInvoicesChart';
import { InfoTooltip } from '@/components/InfoTooltip';
import {
  BANK_BADGE_COLORS,
  COMMITMENT_CATEGORY_META,
} from '@/components/ui/constants';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatBRL, formatDateBR } from '@/lib/format';
import type { DashboardPayload, NavTab } from '@/types/finance';

interface InvoicesTabProps {
  data: DashboardPayload;
  pluggyConfigured: boolean;
  selectedMonthKey: string | null;
  onSelectMonthKey: (mk: string) => void;
  onNavigate: (tab: NavTab) => void;
}

export function InvoicesTab({
  data,
  pluggyConfigured,
  selectedMonthKey,
  onSelectMonthKey,
  onNavigate,
}: InvoicesTabProps) {
  const [includeCommitments, setIncludeCommitments] = useState(false);

  const selectedInvoiceMonth = useMemo(() => {
    return (
      data.futureInvoices.find((m) => m.monthKey === selectedMonthKey) ??
      data.futureInvoices[0] ??
      null
    );
  }, [data.futureInvoices, selectedMonthKey]);

  const matchingCommitmentMonth = useMemo(() => {
    if (!selectedInvoiceMonth) return null;
    return (
      data.commitments.months.find(
        (cm) => cm.monthKey === selectedInvoiceMonth.monthKey
      ) ?? null
    );
  }, [data.commitments.months, selectedInvoiceMonth]);

  if (!pluggyConfigured && data.futureInvoices.every((m) => m.total === 0)) {
    return (
      <div className="mt-6">
        <EmptyState
          icon={Receipt}
          title="Suas faturas futuras de cartão aparecem aqui"
          description="Conecte gratuitamente seus bancos (Nubank, Bradesco ou Mercado Pago) via Open Finance para enxergar todas as faturas e parcelas dos próximos 12 meses sem digitar nada. Se preferir controlar contas manualmente, use Contas & Compromissos."
          actionLabel="Conectar meus bancos"
          onAction={() => onNavigate('settings')}
          secondaryLabel="Ir para Contas & Compromissos"
          onSecondaryAction={() => onNavigate('commitments')}
        />
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-5 sm:px-7 py-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-[21px] font-medium text-[#261B1A]">
                Previsão Mensal — Próximos 12 Meses
              </h2>
              <InfoTooltip
                align="left"
                title="De onde vêm esses valores?"
                text="Juntamos as faturas já fechadas pelos bancos, as parcelas futuras enviadas via Open Finance e o cálculo automático das parcelas restantes."
              />
            </div>
            <p className="text-[12.5px] text-[#7D6E67]">
              Clique em qualquer mês no gráfico ou na lista abaixo para ver exatamente o que está sendo cobrado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-md border border-[#D8CECA] bg-[#EFE4D6]/60 p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setIncludeCommitments(false)}
                className={`rounded px-2.5 py-1 transition cursor-pointer ${
                  !includeCommitments
                    ? 'bg-[#FAF5EE] font-semibold text-[#710002]'
                    : 'text-[#5C4E48]'
                }`}
              >
                Só Cartões
              </button>
              <button
                type="button"
                onClick={() => setIncludeCommitments(true)}
                className={`rounded px-2.5 py-1 transition cursor-pointer ${
                  includeCommitments
                    ? 'bg-[#FAF5EE] font-semibold text-[#710002]'
                    : 'text-[#5C4E48]'
                }`}
              >
                Cartões + Contas
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-[#4F433E] mb-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] bg-[#710002]" />
            Bradesco
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] bg-[#CFB09C]" />
            Nubank
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px] bg-[#A4968F]" />
            Mercado Pago
          </span>
          {includeCommitments && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[3px] bg-[#4F6352]" />
              Contas & Compromissos
            </span>
          )}
        </div>

        <FutureInvoicesChart
          data={data.futureInvoices}
          height={300}
          includeCommitments={includeCommitments}
          selectedMonthKey={selectedInvoiceMonth?.monthKey}
          onSelectMonth={(mk) => onSelectMonthKey(mk)}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-editorial text-[19px] font-medium">
              Total por Mês
            </h3>
            <span className="text-[12px] text-[#7D6E67] tabular-nums">
              Cartões 12m: {formatBRL(data.totalUsedLimit)}
            </span>
          </div>
          <div className="divide-y divide-[#EAE0D5] text-[13.5px] tabular-nums">
            {data.futureInvoices.map((m) => {
              const isSelected = m.monthKey === selectedInvoiceMonth?.monthKey;
              const valueShown = includeCommitments ? m.combinedTotal : m.total;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => onSelectMonthKey(m.monthKey)}
                  className={`w-full py-2.5 px-3 flex items-center justify-between rounded transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#EFE2D1] font-semibold text-[#710002]'
                      : 'hover:bg-[#EFE2D1]/50 text-[#3A2D2B]'
                  }`}
                >
                  <span>{m.fullMonthLabel}</span>
                  <span>{formatBRL(valueShown)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
          {selectedInvoiceMonth && (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6DDD4] pb-3 mb-4">
                <div>
                  <h3 className="font-editorial text-[20px] font-medium">
                    O que vence em {selectedInvoiceMonth.fullMonthLabel}
                  </h3>
                  <p className="text-[12.5px] text-[#7D6E67] tabular-nums mt-0.5">
                    Bradesco {formatBRL(selectedInvoiceMonth.bradesco)} • Nubank{' '}
                    {formatBRL(selectedInvoiceMonth.nubank)} • Mercado Pago{' '}
                    {formatBRL(selectedInvoiceMonth.mercadopago)}
                    {includeCommitments &&
                      ` • Contas ${formatBRL(selectedInvoiceMonth.plannedExpenses)}`}
                  </p>
                </div>
                <div className="text-[22px] font-bold text-[#710002] tabular-nums">
                  {formatBRL(
                    includeCommitments
                      ? selectedInvoiceMonth.combinedTotal
                      : selectedInvoiceMonth.total
                  )}
                </div>
              </div>

              {selectedInvoiceMonth.items.length === 0 ? (
                <p className="text-sm text-[#7D6E67] py-4 text-center">
                  Nenhuma fatura ou parcela de cartão prevista para este mês.
                </p>
              ) : (
                <div className="divide-y divide-[#EAE0D5] text-[13.5px]">
                  {selectedInvoiceMonth.items.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                              BANK_BADGE_COLORS[item.bank]
                            }`}
                          >
                            {item.bankLabel}
                          </span>
                          <span className="font-medium text-[#261B1A] truncate">
                            {item.description}
                          </span>
                          {item.installmentLabel && (
                            <span className="rounded bg-[#EFE4D6] px-1.5 py-0.5 text-[11px] font-medium text-[#5C473C] tabular-nums">
                              Parcela {item.installmentLabel}
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-[#8A7B73] mt-0.5">
                          {item.source === 'bill'
                            ? `Fatura já fechada pelo banco (vence dia ${formatDateBR(item.date)})`
                            : item.source === 'pending_api'
                              ? 'Parcela agendada diretamente pelo banco via Open Finance'
                              : 'Compras recentes / parcelas calculadas automaticamente'}
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums shrink-0">
                        {formatBRL(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {includeCommitments &&
                matchingCommitmentMonth &&
                matchingCommitmentMonth.occurrences.filter(
                  (o) => o.direction === 'expense'
                ).length > 0 && (
                  <div className="mt-4 pt-4 border-t border-[#E6DDD4]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4F6352]">
                        <CalendarCheck2 className="h-4 w-4" />
                        Contas & Compromissos fora do cartão
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('commitments')}
                        className="text-[12px] text-[#710002] hover:underline cursor-pointer"
                      >
                        Editar →
                      </button>
                    </div>
                    <div className="divide-y divide-[#EAE0D5] text-[13px]">
                      {matchingCommitmentMonth.occurrences
                        .filter((o) => o.direction === 'expense')
                        .map((occ) => {
                          const cat =
                            COMMITMENT_CATEGORY_META[occ.category] ??
                            COMMITMENT_CATEGORY_META.outro;
                          return (
                            <div
                              key={occ.occurrenceId}
                              className="py-2 flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10.5px] font-medium ${cat.badgeClass}`}
                                >
                                  {cat.label}
                                </span>
                                <span
                                  className={`truncate font-medium ${
                                    occ.isPaid ? 'line-through text-[#7D6E67]' : ''
                                  }`}
                                >
                                  {occ.title}
                                </span>
                                {occ.installmentLabel && (
                                  <span className="text-[11px] text-[#7D6E67]">
                                    ({occ.installmentLabel})
                                  </span>
                                )}
                              </div>
                              <span className="font-semibold tabular-nums shrink-0">
                                {formatBRL(occ.amount)}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
            </>
          )}
        </div>
      </div>

      {/* Active Installments: Responsive Cards on Mobile + Table on Desktop */}
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="font-editorial text-[20px] font-medium">
            Compras Parceladas em Andamento nos Cartões
          </h3>
          <InfoTooltip
            align="left"
            title="Resumo dos seus parcelamentos"
            text="Veja todas as compras parceladas que ainda não acabaram, quanto falta pagar em cada uma e em que mês você termina de pagar."
          />
        </div>
        <p className="text-[12.5px] text-[#7D6E67] mb-4">
          Ordenado pelas compras em que ainda falta mais valor para terminar.
        </p>

        {data.activeInstallments.length === 0 ? (
          <p className="text-[13px] text-[#7D6E67] py-4 text-center">
            Nenhuma compra parcelada ativa encontrada nos cartões conectados.
          </p>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="md:hidden space-y-3 tabular-nums">
              {data.activeInstallments.map((inst) => (
                <div
                  key={inst.key}
                  className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-3.5 space-y-1.5 text-[13px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                        BANK_BADGE_COLORS[inst.bank]
                      }`}
                    >
                      {inst.bankLabel}
                    </span>
                    <span className="text-[11.5px] text-[#6D5F58]">
                      Parcela {inst.currentInstallment} de {inst.totalInstallments}
                    </span>
                  </div>
                  <div className="font-semibold text-[#261B1A]">
                    {inst.description}
                  </div>
                  <div className="flex items-center justify-between text-[12.5px] pt-1 border-t border-[#EAE0D5]">
                    <span className="text-[#6D5F58]">
                      {formatBRL(inst.installmentAmount)}/mês • até {inst.lastMonthKey}
                    </span>
                    <strong className="text-[#710002]">
                      Falta {formatBRL(inst.remainingAmount)}
                    </strong>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-[13.5px] tabular-nums">
                <thead>
                  <tr className="border-b border-[#E6DDD4] text-[#6D5F58]">
                    <th className="py-2 pr-3 font-medium">Banco</th>
                    <th className="py-2 pr-3 font-medium">Compra</th>
                    <th className="py-2 pr-3 font-medium">Parcela Atual</th>
                    <th className="py-2 pr-3 font-medium">Valor Mensal</th>
                    <th className="py-2 pr-3 font-medium">Total da Compra</th>
                    <th className="py-2 pr-3 font-medium">Ainda Falta Pagar</th>
                    <th className="py-2 font-medium">Última Parcela</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE0D5]">
                  {data.activeInstallments.map((inst) => (
                    <tr key={inst.key}>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            BANK_BADGE_COLORS[inst.bank]
                          }`}
                        >
                          {inst.bankLabel}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-[#261B1A]">
                        {inst.description}
                      </td>
                      <td className="py-2.5 pr-3">
                        {inst.currentInstallment} de {inst.totalInstallments}
                      </td>
                      <td className="py-2.5 pr-3">
                        {formatBRL(inst.installmentAmount)}
                      </td>
                      <td className="py-2.5 pr-3 text-[#6D5F58]">
                        {formatBRL(inst.totalPurchaseAmount)}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#710002]">
                        {formatBRL(inst.remainingAmount)} ({inst.remainingInstallments}x)
                      </td>
                      <td className="py-2.5 text-[#6D5F58]">{inst.lastMonthKey}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
