'use client';

import React from 'react';
import { CreditCard } from 'lucide-react';
import { InfoTooltip } from '@/components/InfoTooltip';
import { BANK_BADGE_COLORS, CARD_BAR_COLORS } from '@/components/ui/constants';
import { EmptyState } from '@/components/ui/EmptyState';
import { GlossaryBadge } from '@/components/ui/GlossaryBadge';
import { formatBRL, formatDateBR } from '@/lib/format';
import type { CreditCardSummary, DashboardPayload, NavTab } from '@/types/finance';

interface CardsTabProps {
  data: DashboardPayload;
  orderedCards: CreditCardSummary[];
  pluggyConfigured: boolean;
  onNavigate: (tab: NavTab) => void;
}

export function CardsTab({
  data,
  orderedCards,
  pluggyConfigured,
  onNavigate,
}: CardsTabProps) {
  if (!pluggyConfigured || orderedCards.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão conectado ainda"
          description="Ao conectar seus bancos gratuitamente pelo Meu Pluggy (Open Finance), o app mostra aqui quanto de limite está livre e ocupado em cada cartão, além do histórico de faturas fechadas."
          actionLabel="Conectar bancos em Configurações"
          onAction={() => onNavigate('settings')}
          secondaryLabel="Usar Contas & Compromissos"
          onSecondaryAction={() => onNavigate('commitments')}
        />
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-6 py-5">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#6D5F58]">
            <span>Limite Total Somado</span>
            <InfoTooltip
              align="left"
              text="Soma do limite total aprovado nos seus cartões conectados."
            />
          </div>
          <div className="text-[30px] font-bold tabular-nums mt-1">
            {formatBRL(data.totalCreditLimit)}
          </div>
        </div>
        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-6 py-5">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#6D5F58]">
            <span>Limite Ocupado Hoje</span>
            <InfoTooltip text="Tudo que já está comprometido nos cartões somando a fatura atual e todas as parcelas futuras." />
          </div>
          <div className="text-[30px] font-bold text-[#710002] tabular-nums mt-1">
            {formatBRL(data.totalUsedLimit)}
          </div>
        </div>
        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-6 py-5">
          <div className="flex items-center gap-1.5 text-[13.5px] text-[#6D5F58]">
            <span>Limite Disponível p/ Compras</span>
            <InfoTooltip
              align="right"
              text="Quanto você ainda tem livre hoje para passar nos cartões somando os bancos conectados."
            />
          </div>
          <div className="text-[30px] font-bold tabular-nums mt-1">
            {formatBRL(data.totalAvailableLimit)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {orderedCards.map((card) => (
          <div
            key={card.id}
            className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between">
                <span
                  className={`rounded border px-2 py-0.5 text-[11.5px] font-medium ${
                    BANK_BADGE_COLORS[card.bank]
                  }`}
                >
                  {card.bankLabel}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium tabular-nums ${
                    card.utilizationPct >= 80
                      ? 'bg-[#710002]/10 text-[#710002]'
                      : 'bg-[#EFE4D6] text-[#5C473C]'
                  }`}
                >
                  {card.utilizationPct}% ocupado
                </span>
              </div>

              <h3 className="font-editorial text-[21px] font-medium mt-3">
                {card.name}
              </h3>

              <div className="mt-4 space-y-1.5 text-[14px] tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#6D5F58]">Ocupado no cartão:</span>
                  <strong className="text-[#261B1A]">
                    {formatBRL(card.usedLimit)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6D5F58]">Livre para usar:</span>
                  <span>{formatBRL(card.availableLimit)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6D5F58]">Limite total do banco:</span>
                  <span>{formatBRL(card.creditLimit)}</span>
                </div>
              </div>

              <div className="mt-3.5 h-[10px] w-full rounded-full bg-[#ECE2D7] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(3, card.utilizationPct)}%`,
                    backgroundColor: CARD_BAR_COLORS[card.bank],
                  }}
                />
              </div>

              <div className="mt-3 text-[12px] text-[#7D6E67]">
                Dia de vencimento habitual: dia{' '}
                {card.balanceDueDate ? card.balanceDueDate.slice(8, 10) : '—'}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E6DDD4]">
              <div className="text-[12.5px] font-semibold text-[#4A3E3A] mb-2">
                Histórico de faturas fechadas
              </div>
              {card.bills.length === 0 ? (
                <p className="text-[12px] text-[#8A7B73]">
                  Nenhuma fatura fechada retornada pelo banco ainda.
                </p>
              ) : (
                <div className="space-y-1.5 text-[13px] tabular-nums max-h-[170px] overflow-y-auto pr-1">
                  {card.bills.slice(0, 6).map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between text-[#5C4E48]"
                    >
                      <span>Venc. {formatDateBR(b.dueDate)}</span>
                      <span className="font-medium">{formatBRL(b.totalAmount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <GlossaryBadge
        title="Por que o limite ocupado às vezes é maior do que a fatura deste mês?"
        items={[
          {
            term: 'Como compras parceladas ocupam o limite',
            simpleExplanation:
              'Quando você faz uma compra de R$ 600 em 6x de R$ 100, a fatura do mês cobra só R$ 100, mas o banco segura os R$ 600 inteiros do seu limite. A cada fatura paga, R$ 100 voltam a ficar livres.',
          },
          {
            term: 'Uso saudável do limite',
            simpleExplanation:
              'Manter menos de 70% do limite ocupado ajuda a ter margem para imprevistos e costuma favorecer aumentos automáticos de limite pelo banco.',
          },
        ]}
      />
    </div>
  );
}
