'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileText,
  Home,
  KeyRound,
  Link2,
  LogOut,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { CofrinhoProjectionChart } from '@/components/CofrinhoProjectionChart';
import { FutureInvoicesChart } from '@/components/FutureInvoicesChart';
import { InfoTooltip } from '@/components/InfoTooltip';
import {
  formatBRL,
  formatBRLRounded,
  formatDateBR,
  formatSyncTimestamp,
} from '@/lib/format';
import type {
  BankKey,
  CofrinhoVault,
  CreditCardSummary,
  DashboardPayload,
  PluggyCredentialsStatus,
  SyncNotice,
  UserAccountInfo,
  VaultInstitutionKey,
} from '@/types/finance';

type NavTab =
  | 'overview'
  | 'invoices'
  | 'cards'
  | 'cofrinhos'
  | 'statement'
  | 'settings';

const BANK_ORDER: Record<BankKey, number> = {
  bradesco: 1,
  mercadopago: 2,
  nubank: 3,
};

const CARD_BAR_COLORS: Record<BankKey, string> = {
  bradesco: '#710002',
  mercadopago: '#CFB09C',
  nubank: '#710002',
};

const BANK_BADGE_COLORS: Record<VaultInstitutionKey, string> = {
  bradesco: 'bg-[#710002]/10 text-[#710002] border-[#710002]/25',
  nubank: 'bg-[#CFB09C]/30 text-[#5C4332] border-[#CFB09C]',
  mercadopago: 'bg-[#A4968F]/20 text-[#4F443F] border-[#A4968F]/50',
  outro: 'bg-[#EFE4D6] text-[#5C473C] border-[#D8CECA]',
};

const BANK_DISPLAY_LABELS: Record<VaultInstitutionKey, string> = {
  bradesco: 'Bradesco',
  nubank: 'Nubank',
  mercadopago: 'Mercado Pago',
  outro: 'Outro',
};

interface DashboardAppProps {
  initialData: DashboardPayload | null;
  initialError?: string | null;
  accountInfo?: UserAccountInfo | null;
  initialPluggyStatus?: PluggyCredentialsStatus;
}

const EMPTY_PLUGGY_STATUS: PluggyCredentialsStatus = {
  configured: false,
  clientIdMasked: null,
  hasClientSecret: false,
  banks: {
    bradesco: null,
    mercadopago: null,
    nubank: null,
  },
};

export function DashboardApp({
  initialData,
  initialError,
  accountInfo,
  initialPluggyStatus,
}: DashboardAppProps) {
  const router = useRouter();
  const [data, setData] = useState<DashboardPayload | null>(initialData);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<SyncNotice | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  // Per-user Pluggy credentials state (stored encrypted in Supabase)
  const [pluggyStatus, setPluggyStatus] = useState<PluggyCredentialsStatus>(
    initialPluggyStatus ?? EMPTY_PLUGGY_STATUS
  );
  const [pluggyClientId, setPluggyClientId] = useState('');
  const [pluggyClientSecret, setPluggyClientSecret] = useState('');
  const [pluggyItemBradesco, setPluggyItemBradesco] = useState('');
  const [pluggyItemMercadoPago, setPluggyItemMercadoPago] = useState('');
  const [pluggyItemNubank, setPluggyItemNubank] = useState('');
  const [isSavingPluggy, setIsSavingPluggy] = useState(false);
  const [pluggyToast, setPluggyToast] = useState<string | null>(null);
  const [pluggyFormError, setPluggyFormError] = useState<string | null>(null);

  // Selected month in Faturas Futuras tab
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(
    initialData?.futureInvoices?.[0]?.monthKey ?? null
  );

  // Extrato filters
  const [statementBank, setStatementBank] = useState<'all' | BankKey>('all');
  const [statementType, setStatementType] = useState<'all' | 'CREDIT' | 'BANK'>('all');
  const [statementOnlyInstallments, setStatementOnlyInstallments] = useState(false);
  const [statementSearch, setStatementSearch] = useState('');

  // Profile & Multi-Cofrinhos state
  const [userName, setUserName] = useState(initialData?.profile.userName ?? 'Usuário');
  const [monthlyIncome, setMonthlyIncome] = useState(
    initialData?.profile.monthlyIncome ?? 0
  );
  const [editingIncomeInline, setEditingIncomeInline] = useState(false);

  const [vaultsDraft, setVaultsDraft] = useState<CofrinhoVault[]>(
    initialData?.cofrinhos.vaults.map((v) => ({
      id: v.id,
      name: v.name,
      bank: v.bank,
      bankLabel: v.bankLabel,
      baseBalance: v.baseBalance,
      baseDate: v.baseDate,
      targetAmount: v.targetAmount,
      targetDate: v.targetDate,
      cdiPercentage: v.cdiPercentage,
      monthlyContributionPlan: v.monthlyContributionPlan,
      autoLinkBradescoCdb: v.autoLinkBradescoCdb,
    })) ?? []
  );

  const [selectedVaultId, setSelectedVaultId] = useState<string>(
    initialData?.cofrinhos.vaults[0]?.id ?? 'bradesco-viagem'
  );
  const [projectionScope, setProjectionScope] = useState<'all' | 'selected'>('selected');
  const [showAdvancedVaultOpts, setShowAdvancedVaultOpts] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [showZeroNubankCdbs, setShowZeroNubankCdbs] = useState(false);

  useEffect(() => {
    if (!data) return;
    setUserName(data.profile.userName);
    setMonthlyIncome(data.profile.monthlyIncome);
    setVaultsDraft(
      data.cofrinhos.vaults.map((v) => ({
        id: v.id,
        name: v.name,
        bank: v.bank,
        bankLabel: v.bankLabel,
        baseBalance: v.baseBalance,
        baseDate: v.baseDate,
        targetAmount: v.targetAmount,
        targetDate: v.targetDate,
        cdiPercentage: v.cdiPercentage,
        monthlyContributionPlan: v.monthlyContributionPlan,
        autoLinkBradescoCdb: v.autoLinkBradescoCdb,
      }))
    );
    setHasUnsavedChanges(false);
    if (
      data.cofrinhos.vaults.length > 0 &&
      !data.cofrinhos.vaults.some((v) => v.id === selectedVaultId)
    ) {
      setSelectedVaultId(data.cofrinhos.vaults[0].id);
    }
  }, [data, selectedVaultId]);

  // Releitura automática a cada 30 min caso a aba fique aberta (para refletir o ciclo diário do Meu Pluggy)
  useEffect(() => {
    if (!pluggyStatus.configured) return;
    const THIRTY_MIN_MS = 30 * 60 * 1000;
    const timer = window.setInterval(() => {
      void refreshDashboard(false);
    }, THIRTY_MIN_MS);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pluggyStatus.configured]);

  async function refreshDashboard(forcePluggyRefresh: boolean) {
    setIsSyncing(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/dashboard${forcePluggyRefresh ? '?refresh=1' : ''}`,
        { cache: 'no-store' }
      );
      if (res.status === 401) {
        router.replace('/login');
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? 'Falha ao atualizar dados.');
      }
      const payload = json as DashboardPayload;
      setData(payload);
      if (forcePluggyRefresh && payload.syncNotice) {
        setSyncNotice(payload.syncNotice);
      }
      if (!selectedMonthKey && payload.futureInvoices[0]) {
        setSelectedMonthKey(payload.futureInvoices[0].monthKey);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro de conexão.');
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  async function handleSavePluggyCredentials(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingPluggy(true);
    setPluggyFormError(null);
    setPluggyToast(null);

    try {
      const payload: Record<string, string | null | undefined> = {};
      if (pluggyClientId.trim()) payload.clientId = pluggyClientId.trim();
      if (pluggyClientSecret.trim()) payload.clientSecret = pluggyClientSecret.trim();
      if (pluggyItemBradesco.trim()) payload.itemBradesco = pluggyItemBradesco.trim();
      if (pluggyItemMercadoPago.trim()) {
        payload.itemMercadoPago = pluggyItemMercadoPago.trim();
      }
      if (pluggyItemNubank.trim()) payload.itemNubank = pluggyItemNubank.trim();

      const res = await fetch('/api/pluggy-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? 'Erro ao salvar credenciais da Pluggy.');
      }

      setPluggyStatus(json as PluggyCredentialsStatus);
      setPluggyClientId('');
      setPluggyClientSecret('');
      setPluggyItemBradesco('');
      setPluggyItemMercadoPago('');
      setPluggyItemNubank('');
      setPluggyToast('Credenciais salvas com criptografia! Sincronizando seus bancos...');
      await refreshDashboard(true);
      setPluggyToast('Chaves salvas e bancos sincronizados com sucesso.');
      setTimeout(() => setPluggyToast(null), 4000);
    } catch (err) {
      setPluggyFormError(
        err instanceof Error ? err.message : 'Erro ao salvar credenciais.'
      );
    } finally {
      setIsSavingPluggy(false);
    }
  }

  async function handleClearPluggyBank(
    field: 'itemBradesco' | 'itemMercadoPago' | 'itemNubank'
  ) {
    setIsSavingPluggy(true);
    setPluggyFormError(null);
    try {
      const res = await fetch('/api/pluggy-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: null }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? 'Erro ao remover banco.');
      }
      setPluggyStatus(json as PluggyCredentialsStatus);
      await refreshDashboard(true);
    } catch (err) {
      setPluggyFormError(
        err instanceof Error ? err.message : 'Erro ao remover banco.'
      );
    } finally {
      setIsSavingPluggy(false);
    }
  }

  async function persistSettings(
    nextVaults = vaultsDraft,
    nextIncome = monthlyIncome,
    nextUser = userName
  ) {
    setIsSavingConfig(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userName: nextUser,
          monthlyIncome: nextIncome,
          vaults: nextVaults,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error ?? 'Erro ao salvar');
      }
      setHasUnsavedChanges(false);
      setEditingIncomeInline(false);
      await refreshDashboard(false);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar configurações.');
    } finally {
      setIsSavingConfig(false);
    }
  }

  function handleAddNewVault() {
    const newId = `cofrinho-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const created: CofrinhoVault = {
      id: newId,
      name: 'Reserva de Emergência',
      bank: 'nubank',
      bankLabel: 'Nubank',
      baseBalance: 0,
      baseDate: today,
      targetAmount: 3000,
      targetDate: '2027-12',
      cdiPercentage: 100,
      monthlyContributionPlan: 200,
      autoLinkBradescoCdb: false,
    };
    const updated = [...vaultsDraft, created];
    setVaultsDraft(updated);
    setSelectedVaultId(newId);
    setHasUnsavedChanges(true);
    setActiveTab('cofrinhos');
  }

  function updateDraftVault(
    id: string,
    patch: Partial<CofrinhoVault>,
    autoBumpDateToToday = false
  ) {
    const today = new Date().toISOString().slice(0, 10);
    setHasUnsavedChanges(true);
    setVaultsDraft((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        const merged = { ...v, ...patch };
        if (autoBumpDateToToday && !showAdvancedVaultOpts) {
          merged.baseDate = today;
        }
        if (patch.bank) {
          merged.bankLabel = BANK_DISPLAY_LABELS[patch.bank];
          if (patch.bank !== 'bradesco') {
            merged.autoLinkBradescoCdb = false;
          }
        }
        return merged;
      })
    );
  }

  async function handleDeleteVault(id: string) {
    if (vaultsDraft.length <= 1) return;
    const remaining = vaultsDraft.filter((v) => v.id !== id);
    setVaultsDraft(remaining);
    setSelectedVaultId(remaining[0].id);
    await persistSettings(remaining);
  }

  const orderedCards = useMemo<CreditCardSummary[]>(() => {
    if (!data) return [];
    return [...data.creditCards].sort(
      (a, b) => (BANK_ORDER[a.bank] ?? 9) - (BANK_ORDER[b.bank] ?? 9)
    );
  }, [data]);

  const filteredTransactions = useMemo(() => {
    if (!data) return [];
    const q = statementSearch.trim().toLowerCase();
    return data.transactions.filter((tx) => {
      if (statementBank !== 'all' && tx.bank !== statementBank) return false;
      if (statementType !== 'all' && tx.accountType !== statementType) return false;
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
    data,
    statementBank,
    statementType,
    statementOnlyInstallments,
    statementSearch,
  ]);

  const selectedInvoiceMonth = useMemo(() => {
    if (!data) return null;
    return (
      data.futureInvoices.find((m) => m.monthKey === selectedMonthKey) ??
      data.futureInvoices[0] ??
      null
    );
  }, [data, selectedMonthKey]);

  const selectedDraftVault =
    vaultsDraft.find((v) => v.id === selectedVaultId) ?? vaultsDraft[0] ?? null;

  const selectedComputedVault =
    data?.cofrinhos.vaults.find((v) => v.id === selectedVaultId) ??
    data?.cofrinhos.vaults[0] ??
    null;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Visão Geral', icon: Home },
    { id: 'invoices', label: 'Faturas Futuras', icon: Receipt },
    { id: 'cards', label: 'Cartões & Limites', icon: CreditCard },
    { id: 'cofrinhos', label: 'Cofrinhos & Metas', icon: PiggyBank },
    { id: 'statement', label: 'Extrato', icon: FileText },
  ];

  const headerMeta: Record<NavTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Visão Geral',
      subtitle: 'Resumo simples e consolidado de todas as suas contas, cartões e cofrinhos',
    },
    invoices: {
      title: 'Faturas Futuras',
      subtitle:
        'Veja quanto vai pagar de cartão em cada mês e clique nas barras para ver compra por compra',
    },
    cards: {
      title: 'Cartões & Limites',
      subtitle: 'Quanto do limite está livre ou ocupado em cada cartão e histórico de faturas',
    },
    cofrinhos: {
      title: 'Cofrinhos & Metas',
      subtitle:
        'Organize seus objetivos, simule quanto guardar por mês e veja quanto seu dinheiro rende',
    },
    statement: {
      title: 'Extrato Unificado',
      subtitle: 'Todas as compras no cartão e movimentações de conta reunidas em uma lista só',
    },
    settings: {
      title: 'Configurações',
      subtitle: 'Conexões dos bancos via Open Finance, seu nome, renda mensal e ajuda',
    },
  };

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-[#EFE2D1] text-[#261B1A]">
      {/* Sidebar Editorial Clean */}
      <aside className="w-full md:w-[244px] md:h-screen md:sticky md:top-0 shrink-0 bg-[#FAF4EC] border-b md:border-b-0 md:border-r border-[#D8CECA] flex flex-col justify-between">
        <div>
          <div className="px-7 py-6 border-b border-[#E6DDD4] flex items-center justify-between">
            <span className="font-editorial text-[24px] font-semibold tracking-tight text-[#261B1A]">
              Finanças
            </span>
          </div>

          <nav className="py-5 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative w-full flex items-center gap-3 px-7 py-2.5 text-[14.5px] transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#710002] font-medium bg-[#EFE4D6]/35'
                      : 'text-[#4A3E3A] hover:text-[#261B1A] hover:bg-[#EFE4D6]/45'
                  }`}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3.5px] rounded-r bg-[#710002]" />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] ${
                      isActive ? 'text-[#710002]' : 'text-[#6D5F58]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#E6DDD4] py-4 space-y-1">
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="w-full flex items-center gap-3 px-7 py-2 text-[14px] text-[#5C473C] hover:text-[#710002] hover:bg-[#EFE4D6]/45 transition-colors cursor-pointer"
          >
            <BookOpen className="h-[18px] w-[18px] text-[#710002]/80" />
            <span>Como funciona?</span>
          </button>

          <div className="px-7 py-2 flex items-center gap-3 text-[14px] text-[#3E312E]">
            <User className="h-[18px] w-[18px] text-[#6D5F58] shrink-0" />
            <div className="min-w-0">
              <div className="truncate font-medium">
                {data?.profile.userName ?? userName}
              </div>
              {accountInfo?.email && (
                <div className="truncate text-[11px] text-[#8A7B73]">
                  {accountInfo.email}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`relative w-full flex items-center gap-3 px-7 py-2 text-[14px] transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'text-[#710002] font-medium bg-[#EFE4D6]/35'
                : 'text-[#4A3E3A] hover:text-[#261B1A] hover:bg-[#EFE4D6]/45'
            }`}
          >
            {activeTab === 'settings' && (
              <span className="absolute left-0 top-1 bottom-1 w-[3.5px] rounded-r bg-[#710002]" />
            )}
            <Settings
              className={`h-[18px] w-[18px] ${
                activeTab === 'settings' ? 'text-[#710002]' : 'text-[#6D5F58]'
              }`}
            />
            <span>Configurações</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full flex items-center gap-3 px-7 py-2 text-[14px] text-[#6D5F58] hover:text-[#710002] hover:bg-[#EFE4D6]/45 transition-colors cursor-pointer disabled:opacity-60"
          >
            <LogOut className="h-[18px] w-[18px]" />
            <span>{isLoggingOut ? 'Saindo...' : 'Sair da conta'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 w-full px-6 sm:px-9 lg:px-12 py-7 flex flex-col">
        {/* Top Editorial Header */}
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="font-editorial text-[32px] sm:text-[36px] leading-tight font-medium text-[#261B1A]">
              {headerMeta[activeTab].title}
            </h1>
            <p className="text-[14px] text-[#6D5F58] mt-0.5">
              {headerMeta[activeTab].subtitle}
            </p>
          </div>

          <div className="flex flex-col sm:items-end shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CECA] bg-[#FAF5EE] hover:bg-[#EFE4D6] transition px-3 py-1 text-[12.5px] font-medium text-[#4A3E3A] cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#710002]" />
                <span>Guia rápido</span>
              </button>

              <button
                type="button"
                onClick={() => refreshDashboard(true)}
                disabled={isSyncing}
                title="Clique para buscar dados atualizados nos bancos via Open Finance"
                className="inline-flex items-center gap-2 rounded-full border border-[#CFB09C] bg-[#EADACA] hover:bg-[#E2CEBA] disabled:opacity-60 transition px-3.5 py-1 text-[12.5px] font-medium text-[#5C473C] cursor-pointer"
              >
                {isSyncing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#710002]" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-[#8C6D58]" />
                )}
                <span>{isSyncing ? 'Atualizando...' : 'Sincronizado'}</span>
              </button>
            </div>

            {data && (
              <span className="text-[12px] text-[#8A7B73] mt-1.5 flex items-center gap-1">
                {formatSyncTimestamp(data.syncedAt)}
                <InfoTooltip
                  align="right"
                  title="Sincronização Open Finance (Meu Pluggy)"
                  text="O app lê automaticamente o último registro da Pluggy a cada 15 min. No plano gratuito Meu Pluggy, a coleta direta no banco acontece 1x/dia ou clicando em atualizar no portal meu.pluggy.ai (a API não permite forçar essa coleta)."
                />
              </span>
            )}
          </div>
        </header>

        {error && (
          <div className="mt-5 rounded-[10px] border border-[#710002]/30 bg-[#FAF5EE] px-4 py-3 text-sm text-[#710002] flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => refreshDashboard(true)}
              className="underline font-medium cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {syncNotice && (
          <div
            className={`mt-5 rounded-[10px] border px-4 py-3 text-[13px] flex items-start justify-between gap-3 ${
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
                    {syncNotice.message.split('meu.pluggy.ai').slice(1).join('meu.pluggy.ai')}
                  </>
                ) : (
                  syncNotice.message
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="rounded p-0.5 hover:bg-[#EFE4D6] cursor-pointer shrink-0"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {!data ? (
          <div className="mt-10 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-10 text-center text-[#6D5F58]">
            Carregando dados financeiros...
          </div>
        ) : (
          <>
            {/* ========================================================= */}
            {/* TAB 1: VISÃO GERAL                                        */}
            {/* ========================================================= */}
            {activeTab === 'overview' && (
              <div className="mt-6 flex-1 flex flex-col gap-5">
                {!pluggyStatus.configured && (
                  <div className="rounded-[10px] border border-[#CFB09C] bg-[#FAF5EE] px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <KeyRound className="h-5 w-5 text-[#710002] shrink-0 mt-0.5" />
                      <div>
                        <h2 className="font-editorial text-[19px] font-medium text-[#261B1A]">
                          Conecte seus bancos para ver saldos e faturas
                        </h2>
                        <p className="text-[13px] text-[#5C4E48] mt-0.5">
                          Sua conta já está criada e isolada no banco em nuvem. Falta só colar suas chaves da Pluggy (<code>meu.pluggy.ai</code>) em Configurações.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="shrink-0 rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-4 py-2 text-[13px] font-medium transition cursor-pointer"
                    >
                      Configurar chaves Pluggy →
                    </button>
                  </div>
                )}

                {/* 3 Top KPI Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Card 1: Saldo em Conta */}
                  <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-6 py-5 flex flex-col justify-between min-h-[144px]">
                    <div className="flex items-center gap-1.5 text-[14px] font-medium text-[#3A2D2B]">
                      <span>Saldo em Conta</span>
                      <InfoTooltip
                        align="left"
                        title="Dinheiro livre nas contas"
                        text="Soma do saldo disponível hoje nas suas contas correntes conectadas. Não mistura limite de cartão nem dinheiro separado em cofrinhos."
                      />
                    </div>
                    <div className="text-[32px] font-bold tracking-tight text-[#1F1514] tabular-nums my-1.5">
                      {formatBRL(data.checkingTotal)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[#6D5F58] tabular-nums">
                      {data.checkingAccounts.map((a) => (
                        <span key={a.id} className="inline-flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#A4968F]" />
                          {a.bankLabel}:{' '}
                          <strong className="font-medium text-[#3A2D2B]">
                            {formatBRL(a.balance)}
                          </strong>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Card 2: Faturas Próximo Mês */}
                  <div
                    onClick={() => setActiveTab('invoices')}
                    className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] hover:border-[#BFAEA8] transition px-6 py-5 flex flex-col justify-between min-h-[144px] cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#3A2D2B]">
                        <span>Faturas Próximo Mês</span>
                        <InfoTooltip
                          title="Total dos cartões no mês"
                          text="Soma de todas as faturas de cartão que vencem neste próximo ciclo somando todos os seus bancos. Clique no card para ver cada compra."
                        />
                      </span>
                      <span className="rounded bg-[#EFE4D6] px-2 py-0.5 text-[11.5px] font-medium text-[#5C473C]">
                        {data.futureInvoices[0]?.fullMonthLabel}
                      </span>
                    </div>
                    <div className="text-[32px] font-bold tracking-tight text-[#1F1514] tabular-nums my-1.5">
                      {formatBRL(data.nextMonthInvoiceTotal)}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#6D5F58] tabular-nums">
                      <span>
                        {data.nextDueInDays !== null
                          ? data.nextDueInDays === 0
                            ? `Vence hoje (${data.nextDueBank})`
                            : `1º vencimento em ${data.nextDueInDays} dias (${data.nextDueBank})`
                          : 'Consolidado dos cartões'}
                      </span>
                      <span className="underline decoration-[#CFB09C] text-[#5C473C]">
                        Ver detalhes →
                      </span>
                    </div>
                  </div>

                  {/* Card 3: Saldo em Cofrinhos */}
                  <div
                    onClick={() => setActiveTab('cofrinhos')}
                    className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] hover:border-[#BFAEA8] transition px-6 py-5 flex flex-col justify-between min-h-[144px] cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#3A2D2B]">
                        <span>Saldo em Cofrinhos</span>
                        <InfoTooltip
                          align="right"
                          title="Dinheiro guardado rendendo"
                          text="Soma de todos os seus cofrinhos e reservas cadastrados no app, já calculando quanto eles rendem por mês pela taxa oficial do CDI."
                        />
                      </span>
                      <span className="rounded-full border border-[#D6B4A5] bg-[#F2E4DA] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#710002] tabular-nums">
                        +{data.cofrinhos.weightedCdiPercentage}% CDI
                      </span>
                    </div>
                    <div className="text-[32px] font-bold tracking-tight text-[#1F1514] tabular-nums my-1.5">
                      {formatBRL(data.cofrinhos.totalBalance)}
                    </div>
                    <div className="text-[12.5px] text-[#6D5F58] flex items-center justify-between gap-2 tabular-nums">
                      <span>
                        Rende aprox.{' '}
                        <strong className="text-[#3A2D2B]">
                          +{formatBRL(data.cofrinhos.totalEstimatedMonthlyYieldGross)}/mês
                        </strong>
                      </span>
                      <span className="underline decoration-[#CFB09C] text-[#5C473C] shrink-0">
                        Editar cofrinhos →
                      </span>
                    </div>
                  </div>
                </div>

                {/* Middle Row */}
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Faturas Futuras por Banco */}
                  <div className="lg:col-span-8 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-7 py-6 flex flex-col justify-between">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-editorial text-[21px] font-medium text-[#261B1A]">
                            Faturas Futuras por Banco
                          </h2>
                          <InfoTooltip
                            align="left"
                            title="Como ler este gráfico"
                            text="Cada coluna mostra quanto você vai pagar de cartão naquele mês, empilhando as cores de cada banco. Colunas sólidas são faturas próximas; colunas listradas são projeções das parcelas nos meses seguintes."
                          />
                        </div>
                        <p className="text-[12.5px] text-[#7D6E67] mt-0.5">
                          Passe o mouse para ver o valor por banco ou clique na coluna para abrir as compras do mês
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-[#4F433E]">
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
                      </div>
                    </div>

                    <div className="my-auto">
                      <FutureInvoicesChart
                        data={data.futureInvoices.slice(0, 6)}
                        height={310}
                        onSelectMonth={(mk) => {
                          setSelectedMonthKey(mk);
                          setActiveTab('invoices');
                        }}
                      />
                    </div>
                  </div>

                  {/* Limites dos Cartões */}
                  <div className="lg:col-span-4 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-7 py-6 flex flex-col justify-between">
                    <div className="flex items-baseline justify-between gap-2 mb-4">
                      <div className="flex items-center gap-1.5">
                        <h2 className="font-editorial text-[21px] font-medium text-[#261B1A]">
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

                    <div className="space-y-5 my-auto">
                      {orderedCards.map((card) => {
                        const barColor = CARD_BAR_COLORS[card.bank] ?? '#710002';
                        return (
                          <div key={card.id}>
                            <div className="flex items-baseline justify-between text-[14px] tabular-nums">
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

                            <div className="mt-2 h-[11px] w-full rounded-full bg-[#ECE2D7] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${Math.max(3, card.utilizationPct)}%`,
                                  backgroundColor: barColor,
                                }}
                              />
                            </div>

                            <div className="mt-1.5 flex items-center justify-between text-[12px] text-[#7D6E67] tabular-nums">
                              <span>Disponível {formatBRLRounded(card.availableLimit)}</span>
                              <span>{card.utilizationPct}% ocupado</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-[#E6DDD4] flex items-center justify-between text-[12.5px] text-[#5C4E48] tabular-nums">
                      <span>Soma dos 3 cartões</span>
                      <span>
                        <strong className="text-[#261B1A]">
                          {formatBRL(data.totalUsedLimit)}
                        </strong>{' '}
                        / {formatBRL(data.totalCreditLimit)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Full-Width Area: Cofrinhos & Metas */}
                <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-7 py-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <h2 className="font-editorial text-[20px] font-medium text-[#261B1A]">
                        Cofrinhos & Metas
                      </h2>
                      <InfoTooltip
                        align="left"
                        title="Seus objetivos financeiros"
                        text="Cadastre quantos cofrinhos quiser (viagem, emergência, carro...). Clique em qualquer cofrinho abaixo para atualizar o valor ou simular quanto guardar por mês."
                      />
                      <span className="rounded-full border border-[#D8CECA] bg-[#EFE4D6]/80 px-2.5 py-0.5 text-[11.5px] text-[#5C473C] tabular-nums">
                        Taxa CDI hoje: {data.cdi.annualRatePct}% ao ano
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleAddNewVault}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#CFB09C] bg-[#EFE4D6]/70 hover:bg-[#E7D6C4] px-3 py-1.5 text-[12.5px] font-medium text-[#5C473C] transition cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#710002]" />
                        Novo cofrinho
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('cofrinhos')}
                        className="text-[12.5px] font-medium text-[#710002] hover:underline cursor-pointer"
                      >
                        Abrir simulador →
                      </button>
                    </div>
                  </div>

                  <div
                    className={`grid gap-5 ${
                      data.cofrinhos.vaults.length > 1
                        ? 'grid-cols-1 xl:grid-cols-2'
                        : 'grid-cols-1'
                    }`}
                  >
                    {data.cofrinhos.vaults.map((vault) => (
                      <div
                        key={vault.id}
                        onClick={() => {
                          setSelectedVaultId(vault.id);
                          setActiveTab('cofrinhos');
                        }}
                        className={`rounded-lg cursor-pointer transition ${
                          data.cofrinhos.vaults.length > 1
                            ? 'border border-[#E6DDD4] bg-[#FDF9F3] hover:border-[#CFB09C] p-4'
                            : 'hover:opacity-95'
                        }`}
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
                            +{formatBRL(vault.estimatedMonthlyYieldGross)}/mês estimado via CDI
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
                                acumulados de {formatBRL(vault.targetAmount)} ({vault.progressPct}%)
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
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 2: FATURAS FUTURAS                                    */}
            {/* ========================================================= */}
            {activeTab === 'invoices' && (
              <div className="mt-6 space-y-5">
                <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] px-7 py-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-editorial text-[21px] font-medium text-[#261B1A]">
                          Previsão de Faturas — Próximos 12 Meses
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

                    <div className="flex items-center gap-5 text-[13px] text-[#4F433E]">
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
                    </div>
                  </div>

                  <FutureInvoicesChart
                    data={data.futureInvoices}
                    height={300}
                    selectedMonthKey={selectedInvoiceMonth?.monthKey}
                    onSelectMonth={(mk) => setSelectedMonthKey(mk)}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-editorial text-[19px] font-medium">
                        Total por Mês
                      </h3>
                      <span className="text-[12px] text-[#7D6E67] tabular-nums">
                        12 meses: {formatBRL(data.totalUsedLimit)}
                      </span>
                    </div>
                    <div className="divide-y divide-[#EAE0D5] text-[13.5px] tabular-nums">
                      {data.futureInvoices.map((m) => {
                        const isSelected = m.monthKey === selectedInvoiceMonth?.monthKey;
                        return (
                          <button
                            key={m.monthKey}
                            type="button"
                            onClick={() => setSelectedMonthKey(m.monthKey)}
                            className={`w-full py-2.5 px-3 flex items-center justify-between rounded transition cursor-pointer ${
                              isSelected
                                ? 'bg-[#EFE2D1] font-semibold text-[#710002]'
                                : 'hover:bg-[#EFE2D1]/50 text-[#3A2D2B]'
                            }`}
                          >
                            <span>{m.fullMonthLabel}</span>
                            <span>{formatBRL(m.total)}</span>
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
                            </p>
                          </div>
                          <div className="text-[22px] font-bold text-[#710002] tabular-nums">
                            {formatBRL(selectedInvoiceMonth.total)}
                          </div>
                        </div>

                        {selectedInvoiceMonth.items.length === 0 ? (
                          <p className="text-sm text-[#7D6E67] py-6 text-center">
                            Nenhuma fatura ou parcela prevista para este mês.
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
                                        : 'Calculado a partir do limite em aberto / parcelas do cartão'}
                                  </div>
                                </div>
                                <span className="font-semibold tabular-nums shrink-0">
                                  {formatBRL(item.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Active Installments Table */}
                <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-editorial text-[20px] font-medium">
                      Compras Parceladas em Andamento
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

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13.5px] tabular-nums">
                      <thead>
                        <tr className="border-b border-[#E6DDD4] text-[#6D5F58]">
                          <th className="py-2 pr-3 font-medium">Banco</th>
                          <th className="py-2 pr-3 font-medium">Compra</th>
                          <th className="py-2 pr-3 font-medium">Parcela Atual</th>
                          <th className="py-2 pr-3 font-medium">Valor Mensal</th>
                          <th className="py-2 pr-3 font-medium">Valor Total da Compra</th>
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
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 3: CARTÕES & LIMITES                                  */}
            {/* ========================================================= */}
            {activeTab === 'cards' && (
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
                        text="Quanto você ainda tem livre hoje para passar nos cartões somando os 3 bancos."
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
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 4: COFRINHOS & METAS (Simplificada & Super Intuitiva!) */}
            {/* ========================================================= */}
            {activeTab === 'cofrinhos' && (
              <div className="mt-6 space-y-5">
                {/* 4 Friendly Top KPIs with Tooltips */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                  <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
                    <div className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
                      <span>Total Guardado</span>
                      <InfoTooltip
                        align="left"
                        title="Soma dos seus cofrinhos"
                        text="Todo o dinheiro que você tem separado hoje somando todos os cofrinhos cadastrados abaixo."
                      />
                    </div>
                    <div className="text-[28px] font-bold tabular-nums mt-1">
                      {formatBRL(data.cofrinhos.totalBalance)}
                    </div>
                    <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
                      Em {data.cofrinhos.vaults.length}{' '}
                      {data.cofrinhos.vaults.length === 1 ? 'cofrinho' : 'cofrinhos'}
                    </div>
                  </div>

                  <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
                    <div className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
                      <span>Quanto Rende por Mês</span>
                      <InfoTooltip
                        title="Ganho automático (CDI)"
                        text={`Calculado com a taxa oficial do CDI de hoje (${data.cdi.annualRatePct}% ao ano). Mostra quanto seu dinheiro guardado cresce sozinho por mês.`}
                      />
                    </div>
                    <div className="text-[28px] font-bold text-[#710002] tabular-nums mt-1">
                      +{formatBRL(data.cofrinhos.totalEstimatedMonthlyYieldGross)}
                    </div>
                    <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
                      Já descontando IR aproximado: +
                      {formatBRL(data.cofrinhos.totalEstimatedMonthlyYieldNet)}/mês
                    </div>
                  </div>

                  <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
                    <div className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
                      <span>Planejado Guardar / Mês</span>
                      <InfoTooltip
                        title="Meta de depósito mensal"
                        text="Soma de quanto você pretende guardar por mês em todos os seus cofrinhos."
                      />
                    </div>
                    <div className="text-[28px] font-bold tabular-nums mt-1">
                      {formatBRL(data.cofrinhos.totalMonthlyContributionPlan)}
                    </div>
                    <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
                      Rendimento médio: {data.cofrinhos.weightedCdiPercentage}% do CDI
                    </div>
                  </div>

                  {/* Sobra Livre no Mês — com edição rápida da Renda Mensal ali mesmo! */}
                  <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
                    <div className="flex items-center justify-between gap-1 text-[13px] text-[#6D5F58]">
                      <span className="flex items-center gap-1.5">
                        <span>Sobra Livre no Mês</span>
                        <InfoTooltip
                          align="right"
                          title="Seu fôlego financeiro"
                          text="Pegamos sua renda mensal, tiramos as faturas de cartão do próximo mês e tiramos o valor que você planeja guardar nos cofrinhos. O resultado é o que sobra livre."
                        />
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingIncomeInline((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11.5px] text-[#710002] hover:underline cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Renda
                      </button>
                    </div>

                    {editingIncomeInline ? (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="number"
                          step="50"
                          value={monthlyIncome}
                          onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                          className="w-full rounded border border-[#CFB09C] bg-[#FDFBF7] px-2.5 py-1 text-sm tabular-nums"
                          placeholder="Sua renda mensal"
                        />
                        <button
                          type="button"
                          onClick={() => persistSettings(vaultsDraft, monthlyIncome, userName)}
                          className="rounded bg-[#710002] px-2.5 py-1 text-xs font-medium text-[#FAF5EE] cursor-pointer"
                        >
                          OK
                        </button>
                      </div>
                    ) : (
                      (() => {
                        const freeAfterBillsAndGoals =
                          data.profile.monthlyIncome -
                          data.nextMonthInvoiceTotal -
                          data.cofrinhos.totalMonthlyContributionPlan;
                        return (
                          <>
                            <div
                              className={`text-[28px] font-bold tabular-nums mt-1 ${
                                freeAfterBillsAndGoals >= 0
                                  ? 'text-[#261B1A]'
                                  : 'text-[#710002]'
                              }`}
                            >
                              {formatBRL(freeAfterBillsAndGoals)}
                            </div>
                            <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
                              Renda {formatBRLRounded(data.profile.monthlyIncome)} − Faturas −
                              Cofrinhos
                            </div>
                          </>
                        );
                      })()
                    )}
                  </div>
                </div>

                {/* Meus Cofrinhos Selector Grid */}
                <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="font-editorial text-[20px] font-medium">
                        Meus Cofrinhos
                      </h3>
                      <p className="text-[12.5px] text-[#7D6E67]">
                        Clique em um cofrinho para editar os valores abaixo, ou crie um novo objetivo (viagem, reserva de emergência, troca de celular...).
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddNewVault}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-4 py-2 text-[13px] font-medium transition cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Criar Novo Cofrinho
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {data.cofrinhos.vaults.map((v) => {
                      const isSelected = v.id === selectedVaultId;
                      const remaining = Math.max(0, v.targetAmount - v.currentBalance);
                      return (
                        <div
                          key={v.id}
                          onClick={() => setSelectedVaultId(v.id)}
                          className={`rounded-lg border p-4 cursor-pointer transition flex flex-col justify-between ${
                            isSelected
                              ? 'border-[#710002] bg-[#F5EBE0] ring-1 ring-[#710002]/30'
                              : 'border-[#E2D8CE] bg-[#FDF9F3] hover:border-[#CFB09C]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                                  BANK_BADGE_COLORS[v.bank]
                                }`}
                              >
                                {v.bankLabel}
                              </span>
                              <span className="text-[11.5px] font-semibold text-[#710002] tabular-nums">
                                {v.cdiPercentage}% do CDI
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-baseline justify-between gap-2">
                              <h4 className="font-editorial text-[18px] font-medium text-[#261B1A]">
                                {v.name}
                              </h4>
                              {v.autoLinkBradescoCdb && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#6D5F58]">
                                  <Link2 className="h-3 w-3 text-[#710002]" /> Auto Bradesco
                                </span>
                              )}
                            </div>

                            <div className="text-[24px] font-bold tabular-nums text-[#1F1514] mt-1">
                              {formatBRL(v.currentBalance)}
                            </div>
                          </div>

                          <div className="mt-3">
                            {v.targetAmount > 0 ? (
                              <>
                                <div className="h-[8px] w-full rounded-full bg-[#E6DCD0] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#710002]"
                                    style={{ width: `${Math.max(3, v.progressPct)}%` }}
                                  />
                                </div>
                                <div className="mt-1.5 flex items-center justify-between text-[12px] text-[#5C4E48] tabular-nums">
                                  <span>
                                    {remaining <= 0
                                      ? '🎉 Meta concluída!'
                                      : `Faltam ${formatBRL(remaining)} p/ ${formatBRLRounded(
                                          v.targetAmount
                                        )}`}
                                  </span>
                                  <span>+{formatBRL(v.estimatedMonthlyYieldGross)}/mês</span>
                                </div>
                              </>
                            ) : (
                              <div className="mt-1.5 flex items-center justify-between text-[12px] text-[#6D5F58] tabular-nums">
                                <span>Reserva sem valor limite</span>
                                <span>+{formatBRL(v.estimatedMonthlyYieldGross)}/mês</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Projection Chart + Clean Human-Friendly Cofrinho Editor */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: Curva de Evolução + Resumo em Português simples */}
                  <div className="lg:col-span-7 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <h3 className="font-editorial text-[20px] font-medium">
                            Simulação de Crescimento —{' '}
                            {projectionScope === 'all'
                              ? 'Todos os Cofrinhos'
                              : selectedComputedVault?.name ?? 'Cofrinho'}
                          </h3>
                          <InfoTooltip
                            align="left"
                            title="Como funciona a simulação"
                            text="Mostra mês a mês quanto você terá juntando o valor que já está guardado hoje + o quanto você planeja guardar por mês + os juros do CDI."
                          />
                        </div>

                        <div className="inline-flex rounded-md border border-[#D8CECA] bg-[#EFE4D6]/60 p-0.5 text-[12px]">
                          <button
                            type="button"
                            onClick={() => setProjectionScope('selected')}
                            className={`rounded px-2.5 py-1 transition cursor-pointer ${
                              projectionScope === 'selected'
                                ? 'bg-[#FAF5EE] font-medium text-[#710002]'
                                : 'text-[#5C4E48]'
                            }`}
                          >
                            Só este cofrinho
                          </button>
                          <button
                            type="button"
                            onClick={() => setProjectionScope('all')}
                            className={`rounded px-2.5 py-1 transition cursor-pointer ${
                              projectionScope === 'all'
                                ? 'bg-[#FAF5EE] font-medium text-[#710002]'
                                : 'text-[#5C4E48]'
                            }`}
                          >
                            Todos somados
                          </button>
                        </div>
                      </div>

                      {/* Plain-Portuguese Summary Banner */}
                      {(() => {
                        const activeSeries =
                          projectionScope === 'all'
                            ? data.cofrinhos.combinedProjectionSeries
                            : selectedComputedVault?.projectionSeries ??
                              data.cofrinhos.combinedProjectionSeries;
                        const lastPoint = activeSeries[activeSeries.length - 1];
                        const monthlyPlan =
                          projectionScope === 'all'
                            ? data.cofrinhos.totalMonthlyContributionPlan
                            : selectedComputedVault?.monthlyContributionPlan ?? 0;

                        return (
                          <div className="mb-4 rounded-lg border border-[#E2D5C7] bg-[#F5ECE0] px-4 py-3 text-[13px] text-[#3A2D2B] leading-relaxed">
                            {projectionScope === 'selected' &&
                            selectedComputedVault &&
                            selectedComputedVault.targetAmount > 0 ? (
                              selectedComputedVault.monthsToGoalEstimated === 0 ? (
                                <span>
                                  🎉 <strong>Meta batida!</strong> Você já ultrapassou o objetivo de{' '}
                                  <strong>{formatBRL(selectedComputedVault.targetAmount)}</strong>.
                                  Em 12 meses, mantendo{' '}
                                  <strong>{formatBRL(monthlyPlan)}/mês</strong>, você chega a{' '}
                                  <strong className="text-[#710002]">
                                    {formatBRL(lastPoint?.balance ?? 0)}
                                  </strong>
                                  .
                                </span>
                              ) : (
                                <span>
                                  Guardando <strong>{formatBRL(monthlyPlan)}/mês</strong>, você
                                  atinge a meta de{' '}
                                  <strong>{formatBRL(selectedComputedVault.targetAmount)}</strong>{' '}
                                  {selectedComputedVault.monthsToGoalEstimated !== null ? (
                                    <>
                                      em cerca de{' '}
                                      <strong className="text-[#710002]">
                                        {selectedComputedVault.monthsToGoalEstimated}{' '}
                                        {selectedComputedVault.monthsToGoalEstimated === 1
                                          ? 'mês'
                                          : 'meses'}
                                      </strong>
                                    </>
                                  ) : (
                                    'em mais de 3 anos'
                                  )}
                                  . Daqui a 1 ano, seu saldo estimado será de{' '}
                                  <strong>{formatBRL(lastPoint?.balance ?? 0)}</strong> (sendo{' '}
                                  <strong className="text-[#710002]">
                                    +{formatBRL(lastPoint?.yieldAccumulated ?? 0)}
                                  </strong>{' '}
                                  ganhos só de rendimento).
                                </span>
                              )
                            ) : (
                              <span>
                                Guardando <strong>{formatBRL(monthlyPlan)}/mês</strong>, daqui a 12
                                meses você terá aproximadamente{' '}
                                <strong className="text-[#710002]">
                                  {formatBRL(lastPoint?.balance ?? 0)}
                                </strong>{' '}
                                (sendo{' '}
                                <strong>+{formatBRL(lastPoint?.yieldAccumulated ?? 0)}</strong>{' '}
                                ganhos só de juros do CDI).
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <CofrinhoProjectionChart
                      data={
                        projectionScope === 'all'
                          ? data.cofrinhos.combinedProjectionSeries
                          : selectedComputedVault?.projectionSeries ??
                            data.cofrinhos.combinedProjectionSeries
                      }
                      targetAmount={
                        projectionScope === 'all'
                          ? data.cofrinhos.totalTargetAmount
                          : selectedComputedVault?.targetAmount ?? 0
                      }
                    />
                  </div>

                  {/* Right: Intuitive Editor without technical jargon */}
                  {selectedDraftVault && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        persistSettings();
                      }}
                      className="lg:col-span-5 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-editorial text-[20px] font-medium">
                          Editar: {selectedDraftVault.name}
                        </h3>
                        <div className="flex items-center gap-2">
                          {savedToast && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#710002]/10 px-2.5 py-0.5 text-xs font-medium text-[#710002]">
                              <Check className="h-3.5 w-3.5" /> Salvo!
                            </span>
                          )}
                          {vaultsDraft.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteVault(selectedDraftVault.id)}
                              title="Excluir este cofrinho"
                              className="rounded p-1.5 text-[#8A7B73] hover:text-[#710002] hover:bg-[#EFE4D6] transition cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px]">
                        <div>
                          <label className="flex items-center gap-1 text-[#4A3E3A] font-medium mb-1">
                            <span>Nome do objetivo</span>
                          </label>
                          <input
                            type="text"
                            placeholder="Ex: Viagem, Reserva..."
                            value={selectedDraftVault.name}
                            onChange={(e) =>
                              updateDraftVault(selectedDraftVault.id, {
                                name: e.target.value,
                              })
                            }
                            className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
                          />
                        </div>

                        <div>
                          <label className="flex items-center gap-1 text-[#4A3E3A] font-medium mb-1">
                            <span>Onde está guardado?</span>
                          </label>
                          <select
                            value={selectedDraftVault.bank}
                            onChange={(e) =>
                              updateDraftVault(selectedDraftVault.id, {
                                bank: e.target.value as VaultInstitutionKey,
                              })
                            }
                            className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
                          >
                            <option value="bradesco">Bradesco</option>
                            <option value="nubank">Nubank</option>
                            <option value="mercadopago">Mercado Pago</option>
                            <option value="outro">Outro banco / corretora</option>
                          </select>
                        </div>

                        {/* Quanto tem guardado hoje + atalhos de +50 / +100 / -50 */}
                        <div className="sm:col-span-2">
                          <label className="flex items-center gap-1.5 text-[#4A3E3A] font-medium mb-1">
                            <span>Quanto tem guardado hoje? (R$)</span>
                            <InfoTooltip
                              title="Saldo atual do cofrinho"
                              text="Olhe no aplicativo do seu banco quanto tem nesse cofrinho hoje e digite aqui (ou use os botões rápidos abaixo quando guardar/tirar dinheiro)."
                            />
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={selectedDraftVault.baseBalance}
                            onChange={(e) =>
                              updateDraftVault(
                                selectedDraftVault.id,
                                { baseBalance: Math.max(0, Number(e.target.value)) },
                                true
                              )
                            }
                            className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 text-[15px] font-semibold tabular-nums"
                          />
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                            <span className="text-[#7D6E67] mr-1">Ajuste rápido:</span>
                            {[50, 100, 200, -50].map((delta) => (
                              <button
                                key={delta}
                                type="button"
                                onClick={() =>
                                  updateDraftVault(
                                    selectedDraftVault.id,
                                    {
                                      baseBalance: Number(
                                        Math.max(
                                          0,
                                          selectedDraftVault.baseBalance + delta
                                        ).toFixed(2)
                                      ),
                                    },
                                    true
                                  )
                                }
                                className="rounded border border-[#D8CECA] bg-[#EFE4D6]/60 hover:bg-[#E5D4C0] px-2 py-0.5 font-medium text-[#4A3E3A] tabular-nums cursor-pointer"
                              >
                                {delta > 0 ? `+R$ ${delta}` : `-R$ ${Math.abs(delta)}`}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="flex items-center gap-1.5 text-[#4A3E3A] font-medium mb-1">
                            <span>Qual a meta final? (R$)</span>
                            <InfoTooltip
                              title="Objetivo em reais"
                              text="Quanto você quer alcançar nesse cofrinho. Se não tiver um valor final fixo, pode deixar 0."
                            />
                          </label>
                          <input
                            type="number"
                            step="10"
                            value={selectedDraftVault.targetAmount}
                            onChange={(e) =>
                              updateDraftVault(selectedDraftVault.id, {
                                targetAmount: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="flex items-center gap-1.5 text-[#4A3E3A] font-medium mb-1">
                            <span>Guardar por mês (R$)</span>
                            <InfoTooltip
                              align="right"
                              title="Simulação mensal"
                              text="Quanto você planeja depositar por mês neste cofrinho. Serve para calcular em quantos meses você bate a meta."
                            />
                          </label>
                          <input
                            type="number"
                            step="10"
                            value={selectedDraftVault.monthlyContributionPlan}
                            onChange={(e) =>
                              updateDraftVault(selectedDraftVault.id, {
                                monthlyContributionPlan: Math.max(
                                  0,
                                  Number(e.target.value)
                                ),
                              })
                            }
                            className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                          />
                        </div>

                        {/* % do CDI com botões rápidos */}
                        <div className="sm:col-span-2">
                          <label className="flex items-center gap-1.5 text-[#4A3E3A] font-medium mb-1">
                            <span>Rendimento do banco (% do CDI)</span>
                            <InfoTooltip
                              title="O que colocar em % do CDI?"
                              text="Quase todos os cofrinhos e caixinhas de bancos (Bradesco, Nubank, Mercado Pago, Itaú) rendem 100% do CDI. Na dúvida, deixe 100."
                            />
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="1"
                              value={selectedDraftVault.cdiPercentage}
                              onChange={(e) =>
                                updateDraftVault(selectedDraftVault.id, {
                                  cdiPercentage: Math.max(0, Number(e.target.value)),
                                })
                              }
                              className="w-28 rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-1.5 tabular-nums"
                            />
                            <div className="flex flex-wrap gap-1.5 text-[11.5px]">
                              {[100, 105, 110, 115].map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() =>
                                    updateDraftVault(selectedDraftVault.id, {
                                      cdiPercentage: pct,
                                    })
                                  }
                                  className={`rounded px-2.5 py-1 font-medium tabular-nums transition cursor-pointer ${
                                    selectedDraftVault.cdiPercentage === pct
                                      ? 'bg-[#710002] text-[#FAF5EE]'
                                      : 'border border-[#D8CECA] bg-[#EFE4D6]/60 text-[#4A3E3A] hover:bg-[#E5D4C0]'
                                  }`}
                                >
                                  {pct}%
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Checkbox Bradesco corrigido (sem quebrar texto em colunas!) */}
                        {selectedDraftVault.bank === 'bradesco' && (
                          <div className="sm:col-span-2 rounded-lg border border-[#E5DBD0] bg-[#F5ECE0]/70 p-3">
                            <label className="flex items-start gap-2.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selectedDraftVault.autoLinkBradescoCdb}
                                onChange={(e) =>
                                  updateDraftVault(selectedDraftVault.id, {
                                    autoLinkBradescoCdb: e.target.checked,
                                  })
                                }
                                className="mt-0.5 h-4 w-4 shrink-0 accent-[#710002]"
                              />
                              <span className="text-[12.5px] leading-snug text-[#3A2D2B]">
                                <strong>Atualizar sozinho pelo extrato do Bradesco</strong>
                                <span className="block text-[11.5px] text-[#6D5F58] mt-0.5">
                                  Novos depósitos e resgates de CDB na sua conta corrente serão
                                  somados ou descontados automaticamente deste cofrinho.
                                </span>
                              </span>
                            </label>
                          </div>
                        )}

                        {/* Opções avançadas recolhidas por padrão */}
                        <div className="sm:col-span-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowAdvancedVaultOpts((v) => !v)}
                            className="inline-flex items-center gap-1 text-[12px] text-[#7D6E67] hover:text-[#261B1A] cursor-pointer"
                          >
                            {showAdvancedVaultOpts ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                            Opções avançadas (data de referência)
                          </button>

                          {showAdvancedVaultOpts && (
                            <div className="mt-2 rounded-md border border-[#E6DDD4] bg-[#FDF9F3] p-3">
                              <label className="flex items-center gap-1.5 text-[12px] text-[#5C4E48] mb-1">
                                <span>Contar depósitos automáticos somente após o dia:</span>
                                <InfoTooltip text="Serve para o app não somar duas vezes um depósito antigo que já estava incluído no seu saldo digitado acima." />
                              </label>
                              <input
                                type="date"
                                value={selectedDraftVault.baseDate}
                                onChange={(e) =>
                                  updateDraftVault(selectedDraftVault.id, {
                                    baseDate: e.target.value,
                                  })
                                }
                                className="w-full rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5 text-xs tabular-nums"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {hasUnsavedChanges && (
                        <div className="rounded-md bg-[#710002]/10 border border-[#710002]/25 px-3 py-2 text-[12px] text-[#710002] font-medium">
                          Você alterou informações acima — clique em Salvar para atualizar o painel.
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSavingConfig}
                        className="w-full rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] font-medium py-2.5 text-[14px] transition cursor-pointer disabled:opacity-60"
                      >
                        {isSavingConfig ? 'Salvando...' : 'Salvar Alterações'}
                      </button>
                    </form>
                  )}
                </div>

                {/* Histórico Automático Bradesco + CDBs Nubank */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-editorial text-[19px] font-medium">
                        Depósitos e Resgates Encontrados no Bradesco
                      </h3>
                      <InfoTooltip
                        align="left"
                        text="Histórico de movimentações de CDB que o app encontrou automaticamente lendo o extrato da sua conta corrente do Bradesco."
                      />
                    </div>
                    <p className="text-[12.5px] text-[#7D6E67] mb-3">
                      Saldo líquido dessas movimentações nos últimos meses:{' '}
                      <strong className="text-[#261B1A]">
                        {formatBRL(data.cofrinhos.bradescoDetectedNetHistory)}
                      </strong>
                      .
                    </p>

                    <div className="divide-y divide-[#EAE0D5] text-[13px] tabular-nums max-h-[280px] overflow-y-auto pr-1">
                      {data.cofrinhos.bradescoMovements.map((m) => (
                        <div
                          key={m.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {m.kind === 'aporte' ? (
                              <ArrowUpRight className="h-4 w-4 text-[#710002] shrink-0" />
                            ) : m.kind === 'resgate' ? (
                              <ArrowDownRight className="h-4 w-4 text-[#8A7B73] shrink-0" />
                            ) : (
                              <Sparkles className="h-4 w-4 text-[#CFB09C] shrink-0" />
                            )}
                            <div className="truncate">
                              <div className="font-medium text-[#261B1A] truncate">
                                {m.kind === 'aporte'
                                  ? 'Depósito no cofrinho (CDB)'
                                  : m.kind === 'resgate'
                                    ? 'Resgate do cofrinho (CDB)'
                                    : 'Rendimento em conta'}
                              </div>
                              <div className="text-[11.5px] text-[#8A7B73]">
                                {formatDateBR(m.date)} • {m.description}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`font-semibold shrink-0 ${
                              m.amount >= 0 ? 'text-[#261B1A]' : 'text-[#7D6E67]'
                            }`}
                          >
                            {m.amount >= 0 ? '+' : ''}
                            {formatBRL(m.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-editorial text-[19px] font-medium">
                          Caixinhas / CDBs do Nubank
                        </h3>
                        <InfoTooltip
                          align="right"
                          text="Investimentos enviados automaticamente pelo Nubank via Open Finance."
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowZeroNubankCdbs(!showZeroNubankCdbs)}
                        className="text-[12px] underline text-[#6D5F58] cursor-pointer"
                      >
                        {showZeroNubankCdbs ? 'Ocultar zerados' : 'Ver já resgatados'}
                      </button>
                    </div>
                    <p className="text-[12.5px] text-[#7D6E67] mb-3">
                      Recebidos automaticamente pelo Open Finance.
                    </p>

                    <div className="divide-y divide-[#EAE0D5] text-[13px] tabular-nums max-h-[250px] overflow-y-auto pr-1">
                      {data.nubankInvestments
                        .filter((inv) => showZeroNubankCdbs || inv.balance > 0)
                        .map((inv) => (
                          <div
                            key={inv.id}
                            className="py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-medium truncate">CDB • Nubank</div>
                              <div className="text-[11.5px] text-[#8A7B73]">
                                Rende {inv.rate ?? 100}% do {inv.rateType ?? 'CDI'}
                              </div>
                            </div>
                            <span className="font-semibold shrink-0">
                              {formatBRL(inv.balance)}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 5: EXTRATO UNIFICADO                                  */}
            {/* ========================================================= */}
            {activeTab === 'statement' && (
              <div className="mt-6 space-y-5">
                <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[220px]">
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

                  <div className="mt-4 overflow-x-auto">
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
                              {tx.status === 'PENDING' ? 'Fatura futura / Aberta' : 'Confirmada'}
                            </td>
                            <td className="py-2.5 text-right font-semibold">
                              {formatBRL(tx.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="mt-3 text-[12px] text-[#8A7B73]">
                      Mostrando {Math.min(150, filteredTransactions.length)} de{' '}
                      {filteredTransactions.length} lançamentos.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 6: CONFIGURAÇÕES                                      */}
            {/* ========================================================= */}
            {activeTab === 'settings' && (
              <div className="mt-6 space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div className="flex items-center gap-2">
                        <h3 className="font-editorial text-[20px] font-medium">
                          Bancos Conectados (Open Finance)
                        </h3>
                        <InfoTooltip
                          align="left"
                          text="Gerenciados gratuitamente pelo portal meu.pluggy.ai (até 5 bancos por CPF)."
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => refreshDashboard(true)}
                        disabled={isSyncing}
                        className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-3.5 py-1.5 text-[12.5px] font-medium cursor-pointer disabled:opacity-60"
                      >
                        {isSyncing ? 'Atualizando...' : 'Atualizar dados agora'}
                      </button>
                    </div>

                    <div className="divide-y divide-[#EAE0D5] text-[13.5px]">
                      {data.connections.length === 0 ? (
                        <div className="py-5 text-[13px] text-[#7D6E67]">
                          Nenhum banco conectado ainda. Preencha suas chaves da Pluggy no formulário abaixo para sincronizar.
                        </div>
                      ) : (
                        data.connections.map((c) => (
                          <div
                            key={c.bank}
                            className="py-3.5 flex items-center justify-between gap-4"
                          >
                            <div>
                              <div className="font-semibold text-[#261B1A]">{c.bankLabel}</div>
                              <div className="text-[12px] text-[#7D6E67] tabular-nums">
                                Última leitura do banco:{' '}
                                {c.lastUpdatedAt
                                  ? new Date(c.lastUpdatedAt).toLocaleString('pt-BR')
                                  : '—'}
                              </div>
                            </div>
                            <span className="rounded-full border border-[#CFB09C] bg-[#EADACA] px-2.5 py-0.5 text-[11.5px] font-medium text-[#5C473C]">
                              Ativo
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      persistSettings();
                    }}
                    className="lg:col-span-5 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-4"
                  >
                    <h3 className="font-editorial text-[20px] font-medium">
                      Seu Perfil & Renda
                    </h3>

                    <div className="space-y-3.5 text-[13.5px]">
                      <div>
                        <label className="block text-[#4A3E3A] font-medium mb-1">
                          Seu nome (aparece no menu lateral)
                        </label>
                        <input
                          type="text"
                          value={userName}
                          onChange={(e) => setUserName(e.target.value)}
                          className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-1.5 text-[#4A3E3A] font-medium mb-1">
                          <span>Renda mensal líquida (R$)</span>
                          <InfoTooltip text="Quanto você recebe líquido no mês. Usado apenas para calcular quanto sobra livre depois de pagar as faturas e guardar nos cofrinhos." />
                        </label>
                        <input
                          type="number"
                          step="50"
                          value={monthlyIncome}
                          onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                          className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingConfig}
                      className="w-full rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-4 py-2 text-[13.5px] font-medium cursor-pointer"
                    >
                      {isSavingConfig ? 'Salvando...' : 'Salvar Perfil'}
                    </button>
                  </form>
                </div>

                {/* Credenciais da Pluggy por usuário (armazenadas criptografadas no Supabase) */}
                <form
                  onSubmit={handleSavePluggyCredentials}
                  autoComplete="off"
                  className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <KeyRound className="h-5 w-5 text-[#710002]" />
                        <h3 className="font-editorial text-[20px] font-medium">
                          Suas Chaves da Pluggy (Open Finance)
                        </h3>
                      </div>
                      <p className="text-[12.5px] text-[#6D5F58] mt-0.5">
                        Salvas individualmente na sua conta e criptografadas no banco em nuvem (AES-256). Deixe um campo em branco se quiser manter o valor já salvo.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB09C] bg-[#EFE4D6] px-3 py-1 text-[11.5px] font-medium text-[#5C473C]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#710002]" />
                      {pluggyStatus.configured ? 'Configurado' : 'Pendente'}
                    </span>
                  </div>

                  {pluggyFormError && (
                    <div className="rounded-md border border-[#710002]/30 bg-[#710002]/5 px-3.5 py-2.5 text-[13px] text-[#710002]">
                      {pluggyFormError}
                    </div>
                  )}

                  {pluggyToast && (
                    <div className="rounded-md border border-[#CFB09C] bg-[#EFE4D6]/70 px-3.5 py-2.5 text-[13px] text-[#3A2D2B] flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#710002]" />
                      <span>{pluggyToast}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13.5px]">
                    <div>
                      <label className="block text-[#4A3E3A] font-medium mb-1">
                        Pluggy Client ID
                        {pluggyStatus.clientIdMasked && (
                          <span className="ml-2 text-[11.5px] font-normal text-[#7D6E67]">
                            (atual: {pluggyStatus.clientIdMasked})
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        name="pluggy_client_id"
                        autoComplete="off"
                        data-lpignore="true"
                        placeholder={
                          pluggyStatus.clientIdMasked
                            ? 'Deixe em branco para manter'
                            : 'Ex.: 12345678-1234-1234-1234-123456789abc'
                        }
                        value={pluggyClientId}
                        onChange={(e) => setPluggyClientId(e.target.value)}
                        className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[#4A3E3A] font-medium mb-1">
                        Pluggy Client Secret
                        {pluggyStatus.hasClientSecret && (
                          <span className="ml-2 text-[11.5px] font-normal text-[#7D6E67]">
                            (já salvo com criptografia)
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        name="pluggy_client_secret"
                        autoComplete="new-password"
                        data-lpignore="true"
                        placeholder={
                          pluggyStatus.hasClientSecret
                            ? '•••••••••••• (deixe em branco para manter)'
                            : 'Cole seu Client Secret'
                        }
                        value={pluggyClientSecret}
                        onChange={(e) => setPluggyClientSecret(e.target.value)}
                        className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[13.5px]">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[#4A3E3A] font-medium">
                          Item ID — Bradesco
                        </label>
                        {pluggyStatus.banks.bradesco && (
                          <button
                            type="button"
                            onClick={() => handleClearPluggyBank('itemBradesco')}
                            className="text-[11.5px] text-[#710002] hover:underline cursor-pointer"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder={
                          pluggyStatus.banks.bradesco
                            ? `Atual: ${pluggyStatus.banks.bradesco}`
                            : 'Opcional — UUID do item'
                        }
                        value={pluggyItemBradesco}
                        onChange={(e) => setPluggyItemBradesco(e.target.value)}
                        className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[#4A3E3A] font-medium">
                          Item ID — Mercado Pago
                        </label>
                        {pluggyStatus.banks.mercadopago && (
                          <button
                            type="button"
                            onClick={() => handleClearPluggyBank('itemMercadoPago')}
                            className="text-[11.5px] text-[#710002] hover:underline cursor-pointer"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder={
                          pluggyStatus.banks.mercadopago
                            ? `Atual: ${pluggyStatus.banks.mercadopago}`
                            : 'Opcional — UUID do item'
                        }
                        value={pluggyItemMercadoPago}
                        onChange={(e) => setPluggyItemMercadoPago(e.target.value)}
                        className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[#4A3E3A] font-medium">
                          Item ID — Nubank
                        </label>
                        {pluggyStatus.banks.nubank && (
                          <button
                            type="button"
                            onClick={() => handleClearPluggyBank('itemNubank')}
                            className="text-[11.5px] text-[#710002] hover:underline cursor-pointer"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder={
                          pluggyStatus.banks.nubank
                            ? `Atual: ${pluggyStatus.banks.nubank}`
                            : 'Opcional — UUID do item'
                        }
                        value={pluggyItemNubank}
                        onChange={(e) => setPluggyItemNubank(e.target.value)}
                        className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingPluggy}
                      className="rounded-md bg-[#710002] hover:bg-[#590002] disabled:opacity-60 text-[#FAF5EE] px-5 py-2 text-[13.5px] font-medium transition cursor-pointer"
                    >
                      {isSavingPluggy
                        ? 'Salvando e sincronizando...'
                        : 'Salvar chaves e sincronizar'}
                    </button>
                  </div>
                </form>

                {/* Passo a Passo para outra pessoa usar (ex.: irmão) */}
                <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
                  <h3 className="font-editorial text-[20px] font-medium mb-2">
                    Como outra pessoa usa este mesmo app com dados separados
                  </h3>
                  <p className="text-[13.5px] text-[#5C4E48] mb-4">
                    Cada pessoa entra com o próprio e-mail e senha, e o banco em nuvem (Supabase) mantém tudo 100% isolado:
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[13px]">
                    <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
                      <div className="font-semibold text-[#710002] mb-1">
                        1. Criar login no app
                      </div>
                      <p className="text-[#5C4E48]">
                        Acessar a tela de login, clicar em <strong>Criar conta</strong> com o próprio e-mail e senha (e marcar <em>Lembrar de mim</em> se quiser).
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
                      <div className="font-semibold text-[#710002] mb-1">
                        2. Conectar bancos na Pluggy (grátis)
                      </div>
                      <p className="text-[#5C4E48]">
                        Criar uma conta gratuita em <strong>meu.pluggy.ai</strong> com o próprio CPF, conectar até 5 bancos e gerar <code>Client ID</code>, <code>Client Secret</code> e <code>itemId</code>s.
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
                      <div className="font-semibold text-[#710002] mb-1">
                        3. Colar aqui em Configurações
                      </div>
                      <p className="text-[#5C4E48]">
                        Salvar as chaves no formulário acima. Tudo fica criptografado na conta dessa pessoa e os gráficos já carregam automaticamente.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Modal Editorial: Guia Rápido "Como funciona?" */}
      {showHelpModal && (
        <div
          onClick={() => setShowHelpModal(false)}
          className="fixed inset-0 z-50 bg-[#261B1A]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[12px] border border-[#CFB09C] bg-[#FAF5EE] p-6 sm:p-7 shadow-xl text-[#261B1A]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E6DDD4] pb-3.5">
              <div>
                <h2 className="font-editorial text-[24px] font-medium">
                  Como usar o seu painel Finanças
                </h2>
                <p className="text-[13px] text-[#6D5F58]">
                  Guia rápido e sem termos complicados para aproveitar todas as telas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="rounded-full p-1.5 text-[#6D5F58] hover:bg-[#EFE4D6] hover:text-[#261B1A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px] leading-relaxed">
              <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
                <div className="font-semibold text-[#710002] mb-1">
                  📊 Faturas Futuras (Sólido vs. Listrado)
                </div>
                <p className="text-[#5C4E48]">
                  Soma quanto você vai pagar nos próximos meses em cada banco.{' '}
                  <strong>Barras cheias</strong> são os próximos meses;{' '}
                  <strong>barras listradas</strong> são projeções das parcelas mais distantes. Clique em qualquer barra para ver compra por compra.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
                <div className="font-semibold text-[#710002] mb-1">
                  💳 Limites dos Cartões
                </div>
                <p className="text-[#5C4E48]">
                  Mostra quanto do limite já está ocupado e quanto ainda está livre. Lembre-se: compras parceladas ocupam o valor inteiro da compra e vão liberando limite mês a mês.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
                <div className="font-semibold text-[#710002] mb-1">
                  🐷 Cofrinhos & Metas
                </div>
                <p className="text-[#5C4E48]">
                  Crie quantos objetivos quiser (viagem, emergência, etc.). Digite quanto tem guardado hoje e quanto quer guardar por mês — o app calcula sozinho quanto rende pelo CDI oficial e quando você atinge a meta.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
                <div className="font-semibold text-[#710002] mb-1">
                  🔄 Atualização dos Bancos
                </div>
                <p className="text-[#5C4E48]">
                  No plano gratuito <strong>Meu Pluggy</strong>, os bancos atualizam automaticamente <strong>1x por dia</strong> (ou manualmente no portal <code>meu.pluggy.ai</code>). Depois disso, clique em <strong>Sincronizado</strong> aqui para puxar os dados novos na hora.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-5 py-2 text-[13.5px] font-medium cursor-pointer"
              >
                Entendi, vamos lá!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
