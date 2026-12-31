'use client';

import React from 'react';
import { BookOpen, Menu, RefreshCw, X } from 'lucide-react';
import { InfoTooltip } from '@/components/InfoTooltip';
import { formatSyncTimestamp } from '@/lib/format';
import type { NavTab, SyncNotice } from '@/types/finance';

export const HEADER_META: Record<NavTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Visão Geral',
    subtitle:
      'Raio-X simples do seu mês: quanto entra, quanto está comprometido e quanto sobra livre',
  },
  commitments: {
    title: 'Contas & Compromissos',
    subtitle:
      'Planeje boletos, contas fixas, empréstimos entre amigos e compras fora do cartão mês a mês',
  },
  invoices: {
    title: 'Faturas Futuras',
    subtitle:
      'Veja quanto vai pagar de cartão em cada mês e clique nas barras para conferir compra por compra',
  },
  cards: {
    title: 'Cartões & Limites',
    subtitle:
      'Quanto do limite está livre ou ocupado em cada cartão e histórico de faturas fechadas',
  },
  cofrinhos: {
    title: 'Cofrinhos & Metas',
    subtitle:
      'Organize seus objetivos, simule quanto guardar por mês e veja quanto seu dinheiro rende pelo CDI',
  },
  dollar: {
    title: 'Câmbio & Dólar',
    subtitle:
      'Acompanhe a cotação, compare o preço final com taxas + IOF entre bancos e controle seu preço médio',
  },
  statement: {
    title: 'Extrato Unificado',
    subtitle:
      'Todas as compras no cartão e movimentações de conta corrente reunidas em uma lista só',
  },
  settings: {
    title: 'Configurações',
    subtitle:
      'Seu perfil, renda mensal, conexão opcional dos bancos via Open Finance e guia de uso',
  },
};

interface TopHeaderProps {
  activeTab: NavTab;
  syncedAt: string | null;
  pluggyConfigured: boolean;
  isSyncing: boolean;
  onRefresh: () => void;
  onOpenHelp: () => void;
  onOpenMobileDrawer: () => void;
  error: string | null;
  syncNotice: SyncNotice | null;
  onDismissSyncNotice: () => void;
}

export function TopHeader({
  activeTab,
  syncedAt,
  pluggyConfigured,
  isSyncing,
  onRefresh,
  onOpenHelp,
  onOpenMobileDrawer,
  error,
  syncNotice,
  onDismissSyncNotice,
}: TopHeaderProps) {
  return (
    <>
      {/* Mobile Compact Brand Bar */}
      <div className="md:hidden flex items-center justify-between pb-4 mb-4 border-b border-[#D8CECA]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileDrawer}
            className="rounded-lg border border-[#D8CECA] bg-[#FAF5EE] p-2 text-[#4A3E3A] cursor-pointer"
            aria-label="Abrir menu lateral"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="font-editorial text-[22px] font-semibold text-[#261B1A]">
            Finanças
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenHelp}
            className="rounded-full border border-[#D8CECA] bg-[#FAF5EE] px-2.5 py-1 text-[12px] font-medium text-[#4A3E3A] cursor-pointer"
          >
            Ajuda
          </button>
          {pluggyConfigured && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB09C] bg-[#EADACA] px-2.5 py-1 text-[12px] font-medium text-[#5C473C] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3 w-3 text-[#710002] ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>{isSyncing ? 'Lendo...' : 'Sync'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Editorial Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="font-editorial text-[28px] sm:text-[35px] leading-tight font-medium text-[#261B1A]">
            {HEADER_META[activeTab].title}
          </h1>
          <p className="text-[13.5px] sm:text-[14px] text-[#6D5F58] mt-0.5 max-w-2xl">
            {HEADER_META[activeTab].subtitle}
          </p>
        </div>

        <div className="hidden md:flex flex-col items-end shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CECA] bg-[#FAF5EE] hover:bg-[#EFE4D6] transition px-3 py-1 text-[12.5px] font-medium text-[#4A3E3A] cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#710002]" />
              <span>Guia rápido</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isSyncing}
              title="Clique para buscar dados atualizados na Pluggy"
              className="inline-flex items-center gap-2 rounded-full border border-[#CFB09C] bg-[#EADACA] hover:bg-[#E2CEBA] disabled:opacity-60 transition px-3.5 py-1 text-[12.5px] font-medium text-[#5C473C] cursor-pointer"
            >
              {isSyncing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#710002]" />
              ) : (
                <span
                  className={`h-2 w-2 rounded-full ${
                    pluggyConfigured ? 'bg-[#2E5238]' : 'bg-[#8C6D58]'
                  }`}
                />
              )}
              <span>
                {isSyncing
                  ? 'Atualizando...'
                  : pluggyConfigured
                    ? 'Sincronizado'
                    : 'Modo Manual'}
              </span>
            </button>
          </div>

          {syncedAt && (
            <span className="text-[12px] text-[#8A7B73] mt-1.5 flex items-center gap-1">
              {pluggyConfigured
                ? formatSyncTimestamp(syncedAt)
                : 'Bancos automáticos ainda não conectados'}
              <InfoTooltip
                align="right"
                title="Sincronização Open Finance (Meu Pluggy)"
                text="O app lê automaticamente o último registro da Pluggy a cada 15 min. No plano gratuito Meu Pluggy, a coleta direta no banco acontece 1x/dia ou clicando em atualizar no portal meu.pluggy.ai."
              />
            </span>
          )}
        </div>
      </header>

      {error && (
        <div className="mt-4 rounded-[10px] border border-[#710002]/30 bg-[#FAF5EE] px-4 py-3 text-sm text-[#710002] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="underline font-medium cursor-pointer shrink-0"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {syncNotice && (
        <div
          className={`mt-4 rounded-[10px] border px-4 py-3 text-[13px] flex items-start justify-between gap-3 ${
            syncNotice.kind === 'updated'
              ? 'border-[#CFB09C] bg-[#FAF5EE] text-[#261B1A]'
              : syncNotice.kind === 'blocked'
                ? 'border-[#710002]/35 bg-[#710002]/5 text-[#710002]'
                : 'border-[#D8CECA] bg-[#FAF5EE] text-[#4A3E3A]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <RefreshCw
              className={`h-4 w-4 shrink-0 mt-0.5 ${
                syncNotice.kind === 'blocked' ? 'text-[#710002]' : 'text-[#8C6D58]'
              }`}
            />
            <span>
              {syncNotice.message.includes('meu.pluggy.ai') ? (
                <>
                  {syncNotice.message.split('meu.pluggy.ai')[0]}
                  <a
                    href="https://passport.pluggy.ai/connections"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline text-[#710002] hover:text-[#590002]"
                  >
                    meu.pluggy.ai
                  </a>
                  {syncNotice.message
                    .split('meu.pluggy.ai')
                    .slice(1)
                    .join('meu.pluggy.ai')}
                </>
              ) : (
                syncNotice.message
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissSyncNotice}
            className="rounded p-0.5 hover:bg-[#EFE4D6] cursor-pointer shrink-0"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
