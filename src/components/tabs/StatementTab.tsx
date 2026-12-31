'use client';

import React, { useMemo, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { BANK_BADGE_COLORS } from '@/components/ui/constants';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatBRL, formatDateBR } from '@/lib/format';
import type { BankKey, DashboardPayload, NavTab } from '@/types/finance';

interface StatementTabProps {
  data: DashboardPayload;
  pluggyConfigured: boolean;
  onNavigate: (tab: NavTab) => void;
}

export function StatementTab({
  data,
  pluggyConfigured,
  onNavigate,
}: StatementTabProps) {
  const [statementBank, setStatementBank] = useState<'all' | BankKey>('all');
  const [statementType, setStatementType] = useState<'all' | 'CREDIT' | 'BANK'>(
    'all'
  );
  const [statementOnlyInstallments, setStatementOnlyInstallments] =
    useState(false);
  const [statementSearch, setStatementSearch] = useState('');

  const filteredTransactions = useMemo(() => {
    const q = statementSearch.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (statementBank !== 'all' && tx.bank !== statementBank) return false;
      if (statementType !== 'all' && tx.accountType !== statementType) {
        return false;
      }
      if (
        statementOnlyInstallments &&
        (!tx.totalInstallments || tx.totalInstallments <= 1)
      ) {
        return false;
      }
      if (q && !tx.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [
    data.transactions,
    statementBank,
    statementType,
    statementOnlyInstallments,
    statementSearch,
  ]);

  if (!pluggyConfigured || data.transactions.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState
          icon={FileText}
          title="Extrato bancário automático ainda vazio"
          description="Conecte seus bancos gratuitamente via Meu Pluggy para pesquisar compras de cartão, Pix e movimentações de todos os seus bancos em uma única lista."
          actionLabel="Conectar bancos"
          onAction={() => onNavigate('settings')}
          secondaryLabel="Ver Contas & Compromissos"
          onSecondaryAction={() => onNavigate('commitments')}
        />
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="h-4 w-4 text-[#8A7B73] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar loja, compra ou Pix..."
              value={statementSearch}
              onChange={(e) => setStatementSearch(e.target.value)}
              className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] pl-9 pr-3 py-2 text-[13.5px]"
            />
          </div>

          <select
            value={statementBank}
            onChange={(e) => setStatementBank(e.target.value as 'all' | BankKey)}
            className="rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 text-[13.5px]"
          >
            <option value="all">Todos os bancos</option>
            <option value="bradesco">Bradesco</option>
            <option value="mercadopago">Mercado Pago</option>
            <option value="nubank">Nubank</option>
          </select>

          <select
            value={statementType}
            onChange={(e) =>
              setStatementType(e.target.value as 'all' | 'CREDIT' | 'BANK')
            }
            className="rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 text-[13.5px]"
          >
            <option value="all">Cartões + Contas</option>
            <option value="CREDIT">Só Cartão de Crédito</option>
            <option value="BANK">Só Conta Corrente</option>
          </select>

          <label className="inline-flex items-center gap-2 text-[13px] text-[#4A3E3A] cursor-pointer">
            <input
              type="checkbox"
              checked={statementOnlyInstallments}
              onChange={(e) => setStatementOnlyInstallments(e.target.checked)}
              className="accent-[#710002]"
            />
            Só compras parceladas
          </label>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="md:hidden mt-4 space-y-2.5 tabular-nums">
          {filteredTransactions.slice(0, 100).map((tx) => (
            <div
              key={tx.id}
              className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-3.5 text-[13px] space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded border px-2 py-0.5 text-[10.5px] font-medium ${
                      BANK_BADGE_COLORS[tx.bank]
                    }`}
                  >
                    {tx.bankLabel}
                  </span>
                  <span className="text-[11px] text-[#7D6E67]">
                    {tx.accountType === 'CREDIT' ? 'Cartão' : 'Conta'}
                  </span>
                </div>
                <span className="text-[11.5px] text-[#6D5F58]">
                  {formatDateBR(tx.date)}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3 pt-0.5">
                <div className="min-w-0">
                  <div className="font-medium text-[#261B1A] break-words">
                    {tx.description}
                  </div>
                  {tx.totalInstallments && tx.totalInstallments > 1 && (
                    <span className="inline-block mt-1 rounded bg-[#EFE4D6] px-1.5 py-0.5 text-[11px] text-[#5C473C]">
                      Parcela {tx.installmentNumber} de {tx.totalInstallments}
                    </span>
                  )}
                </div>
                <span className="font-bold text-[#261B1A] shrink-0">
                  {formatBRL(tx.amount)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden md:block mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13.5px] tabular-nums">
            <thead>
              <tr className="border-b border-[#E6DDD4] text-[#6D5F58]">
                <th className="py-2 pr-3 font-medium">Data</th>
                <th className="py-2 pr-3 font-medium">Banco</th>
                <th className="py-2 pr-3 font-medium">Tipo</th>
                <th className="py-2 pr-3 font-medium">Descrição</th>
                <th className="py-2 pr-3 font-medium">Situação</th>
                <th className="py-2 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE0D5]">
              {filteredTransactions.slice(0, 150).map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2.5 pr-3 text-[#6D5F58]">
                    {formatDateBR(tx.date)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                        BANK_BADGE_COLORS[tx.bank]
                      }`}
                    >
                      {tx.bankLabel}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-[#6D5F58]">
                    {tx.accountType === 'CREDIT' ? 'Cartão' : 'Conta'}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-[#261B1A]">
                    {tx.description}
                    {tx.totalInstallments && tx.totalInstallments > 1 && (
                      <span className="ml-2 rounded bg-[#EFE4D6] px-1.5 py-0.5 text-[11px] text-[#5C473C]">
                        Parcela {tx.installmentNumber} de {tx.totalInstallments}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-[11.5px] text-[#7D6E67]">
                    {tx.status === 'PENDING' ? 'Fatura aberta / futura' : 'Confirmada'}
                  </td>
                  <td className="py-2.5 text-right font-semibold">
                    {formatBRL(tx.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 text-[12px] text-[#8A7B73]">
          Mostrando {Math.min(150, filteredTransactions.length)} de{' '}
          {filteredTransactions.length} lançamentos encontrados.
        </div>
      </div>
    </div>
  );
}
