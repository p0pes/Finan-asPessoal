'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopHeader } from '@/components/layout/TopHeader';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { CardsTab } from '@/components/tabs/CardsTab';
import { CofrinhosTab } from '@/components/tabs/CofrinhosTab';
import {
  CommitmentsTab,
  type CommitmentFormInput,
} from '@/components/tabs/CommitmentsTab';
import { DollarTab } from '@/components/tabs/DollarTab';
import { InvoicesTab } from '@/components/tabs/InvoicesTab';
import { OverviewTab } from '@/components/tabs/OverviewTab';
import { SettingsTab } from '@/components/tabs/SettingsTab';
import { StatementTab } from '@/components/tabs/StatementTab';
import { BANK_DISPLAY_LABELS, BANK_ORDER } from '@/components/ui/constants';
import { HelpModal } from '@/components/ui/HelpModal';
import { SkeletonCards } from '@/components/ui/SkeletonCards';
import { ToastNotice, type ToastData } from '@/components/ui/ToastNotice';
import type {
  CofrinhoVault,
  CommitmentKind,
  CreditCardSummary,
  DashboardPayload,
  DollarPurchaseEntry,
  DollarQuotePayload,
  DollarRangeKey,
  DollarUserPreferences,
  NavTab,
  PluggyCredentialsStatus,
  SyncNotice,
  UserAccountInfo,
} from '@/types/finance';

interface DashboardAppProps {
  initialData: DashboardPayload | null;
  initialError?: string | null;
  accountInfo?: UserAccountInfo | null;
  initialPluggyStatus?: PluggyCredentialsStatus;
  initialDollarQuote?: DollarQuotePayload | null;
  initialDollarPreferences?: DollarUserPreferences | null;
  initialDollarPurchases?: DollarPurchaseEntry[];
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

const DEFAULT_DOLLAR_PREFS: DollarUserPreferences = {
  targetVet: null,
  customSpreads: {},
  customIofTravel: null,
  customIofInvest: null,
  preferredPurpose: 'travel',
};

export function DashboardApp({
  initialData,
  initialError,
  accountInfo,
  initialPluggyStatus,
  initialDollarQuote,
  initialDollarPreferences,
  initialDollarPurchases,
}: DashboardAppProps) {
  const router = useRouter();
  const [data, setData] = useState<DashboardPayload | null>(initialData);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<SyncNotice | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  // Onboarding Wizard state (auto-opens for brand-new users)
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    Boolean(
      initialData &&
        !initialData.profile.onboardingCompleted &&
        !initialPluggyStatus?.configured
    )
  );

  // Pluggy status
  const [pluggyStatus, setPluggyStatus] = useState<PluggyCredentialsStatus>(
    initialPluggyStatus ?? EMPTY_PLUGGY_STATUS
  );

  // Invoices & Commitments selected months
  const [selectedInvoiceMonthKey, setSelectedInvoiceMonthKey] = useState<
    string | null
  >(initialData?.futureInvoices?.[0]?.monthKey ?? null);

  const [selectedCommitmentMonthKey, setSelectedCommitmentMonthKey] =
    useState<string>(() => {
      const todayMk = new Date().toISOString().slice(0, 7);
      const hasCurrentPending = initialData?.commitments.months.some(
        (m) => m.monthKey === todayMk && m.pendingCount > 0
      );
      if (hasCurrentPending) return todayMk;
      return (
        initialData?.commitments.referenceMonthKey ??
        initialData?.commitments.months[0]?.monthKey ??
        todayMk
      );
    });
  const [openCommitmentComposer, setOpenCommitmentComposer] = useState(false);

  // Profile & Cofrinhos drafts
  const [userName, setUserName] = useState(
    initialData?.profile.userName ?? 'Usuário'
  );
  const [monthlyIncome, setMonthlyIncome] = useState(
    initialData?.profile.monthlyIncome ?? 0
  );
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
    initialData?.cofrinhos.vaults[0]?.id ?? 'meta-principal'
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  // Dollar & FX state
  const [dollarQuote, setDollarQuote] = useState<DollarQuotePayload | null>(
    initialDollarQuote ?? null
  );
  const [dollarPreferences, setDollarPreferences] =
    useState<DollarUserPreferences>(
      initialDollarPreferences ?? DEFAULT_DOLLAR_PREFS
    );
  const [dollarPurchases, setDollarPurchases] = useState<DollarPurchaseEntry[]>(
    initialDollarPurchases ?? []
  );
  const [isLoadingDollarQuote, setIsLoadingDollarQuote] = useState(false);

  const pushToast = useCallback(
    (kind: ToastData['kind'], message: string) => {
      setToast({ id: Date.now(), kind, message });
    },
    []
  );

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

  const refreshDashboard = useCallback(
    async (forcePluggyRefresh: boolean) => {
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
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro de conexão.');
      } finally {
        setIsSyncing(false);
      }
    },
    [router]
  );

  // Releitura automática a cada 30 min caso a aba fique aberta
  useEffect(() => {
    if (!pluggyStatus.configured) return;
    const timer = window.setInterval(() => {
      void refreshDashboard(false);
    }, 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [pluggyStatus.configured, refreshDashboard]);

  // Caso a cotação inicial do dólar não tenha vindo no SSR, carrega em background
  useEffect(() => {
    if (dollarQuote) return;
    void handleChangeDollarRange('1M');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  async function persistSettings(
    nextVaults = vaultsDraft,
    nextIncome = monthlyIncome,
    nextUser = userName,
    onboardingCompleted?: boolean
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
          ...(typeof onboardingCompleted === 'boolean'
            ? { onboardingCompleted }
            : {}),
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error ?? 'Erro ao salvar');
      }
      setHasUnsavedChanges(false);
      await refreshDashboard(false);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2400);
      pushToast('success', 'Alterações salvas com sucesso!');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Erro ao salvar configurações.';
      setError(msg);
      pushToast('error', msg);
    } finally {
      setIsSavingConfig(false);
    }
  }

  function handleAddNewVault() {
    const newId = `cofrinho-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const created: CofrinhoVault = {
      id: newId,
      name: 'Novo Objetivo',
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
        if (autoBumpDateToToday) {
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

  // Pluggy handlers
  async function handleSavePluggy(
    payload: Record<string, string | null | undefined>
  ): Promise<PluggyCredentialsStatus> {
    const res = await fetch('/api/pluggy-credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error ?? 'Erro ao salvar credenciais da Pluggy.');
    }
    const nextStatus = json as PluggyCredentialsStatus;
    setPluggyStatus(nextStatus);
    await refreshDashboard(true);
    pushToast('success', 'Bancos conectados e sincronizados!');
    return nextStatus;
  }

  async function handleClearPluggyBank(
    field: 'itemBradesco' | 'itemMercadoPago' | 'itemNubank'
  ) {
    await handleSavePluggy({ [field]: null });
  }

  // Commitments CRUD handlers
  async function handleCreateCommitment(input: CommitmentFormInput) {
    const res = await fetch('/api/commitments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error ?? 'Erro ao adicionar compromisso.');
    }
    await refreshDashboard(false);
    pushToast('success', 'Compromisso adicionado ao seu planejamento!');
  }

  async function handleUpdateCommitment(id: string, input: CommitmentFormInput) {
    const res = await fetch('/api/commitments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: 'update', data: input }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error ?? 'Erro ao atualizar compromisso.');
    }
    await refreshDashboard(false);
    pushToast('success', 'Compromisso atualizado!');
  }

  async function handleToggleCommitmentPaid(
    id: string,
    monthKey: string,
    nextPaid: boolean
  ) {
    const res = await fetch('/api/commitments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        action: 'togglePaid',
        monthKey,
        paid: nextPaid,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast('error', json.error ?? 'Erro ao atualizar pagamento.');
      return;
    }
    await refreshDashboard(false);
    pushToast(
      'success',
      nextPaid ? 'Marcado como pago/recebido neste mês!' : 'Voltou para pendente.'
    );
  }

  async function handleDeleteCommitment(id: string) {
    const res = await fetch(`/api/commitments?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      pushToast('error', json.error ?? 'Erro ao excluir compromisso.');
      return;
    }
    await refreshDashboard(false);
    pushToast('info', 'Compromisso removido.');
  }

  // Dollar & FX handlers
  async function handleChangeDollarRange(
    range: DollarRangeKey,
    forceRefresh = false
  ) {
    setIsLoadingDollarQuote(true);
    try {
      const res = await fetch(
        `/api/dollar?range=${range}&onlyQuote=1${forceRefresh ? '&refresh=1' : ''}`,
        { cache: 'no-store' }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? 'Erro ao carregar cotação do dólar.');
      }
      setDollarQuote(json.quote as DollarQuotePayload);
      if (forceRefresh) {
        pushToast('info', 'Cotação do dólar atualizada!');
      }
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Falha ao atualizar dólar.'
      );
    } finally {
      setIsLoadingDollarQuote(false);
    }
  }

  async function handleSaveDollarPreferences(
    patch: Partial<DollarUserPreferences>
  ) {
    const res = await fetch('/api/dollar/preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast('error', json.error ?? 'Erro ao salvar preferências de câmbio.');
      return;
    }
    setDollarPreferences(json as DollarUserPreferences);
    pushToast('success', 'Preferências de câmbio salvas!');
  }

  async function handleAddDollarPurchase(input: {
    purchasedAt: string;
    platform: string;
    usdAmount: number;
    brlTotal?: number;
    effectiveRate?: number;
    notes?: string | null;
  }) {
    const res = await fetch('/api/dollar/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (!res.ok) {
      pushToast('error', json.error ?? 'Erro ao registrar compra de dólar.');
      return;
    }
    setDollarPurchases((prev) => [json as DollarPurchaseEntry, ...prev]);
    pushToast('success', 'Compra de dólar adicionada à sua carteira!');
  }

  async function handleDeleteDollarPurchase(id: string) {
    const res = await fetch(
      `/api/dollar/purchases?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      pushToast('error', 'Erro ao remover registro de compra.');
      return;
    }
    setDollarPurchases((prev) => prev.filter((p) => p.id !== id));
    pushToast('info', 'Registro removido da carteira.');
  }

  const orderedCards = useMemo<CreditCardSummary[]>(() => {
    if (!data) return [];
    return [...data.creditCards].sort(
      (a, b) => (BANK_ORDER[a.bank] ?? 9) - (BANK_ORDER[b.bank] ?? 9)
    );
  }, [data]);

  const pendingCommitmentsCount =
    data?.commitments.pendingCountReferenceMonth ?? 0;

  const dollarTargetHit = Boolean(
    dollarQuote &&
      dollarPreferences.targetVet &&
      dollarQuote.commercialBid <= dollarPreferences.targetVet
  );

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-[#EFE2D1] text-[#261B1A]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        userName={data?.profile.userName ?? userName}
        accountInfo={accountInfo}
        pendingCommitmentsCount={pendingCommitmentsCount}
        dollarRate={dollarQuote?.commercialBid ?? null}
        dollarTargetHit={dollarTargetHit}
        onOpenHelp={() => setShowHelpModal(true)}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        mobileDrawerOpen={mobileDrawerOpen}
        onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
      />

      <main className="flex-1 min-w-0 w-full px-4 sm:px-8 lg:px-11 pt-5 pb-24 md:py-7 flex flex-col">
        <TopHeader
          activeTab={activeTab}
          syncedAt={data?.syncedAt ?? null}
          pluggyConfigured={pluggyStatus.configured}
          isSyncing={isSyncing}
          onRefresh={() => {
            if (pluggyStatus.configured) {
              void refreshDashboard(true);
            } else {
              setActiveTab('settings');
            }
          }}
          onOpenHelp={() => setShowHelpModal(true)}
          onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
          error={error}
          syncNotice={syncNotice}
          onDismissSyncNotice={() => setSyncNotice(null)}
        />

        {!data ? (
          <SkeletonCards count={4} />
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewTab
                data={data}
                orderedCards={orderedCards}
                pluggyStatus={pluggyStatus}
                dollarQuote={dollarQuote}
                dollarPreferences={dollarPreferences}
                onNavigate={setActiveTab}
                onSelectInvoiceMonth={(mk) => {
                  setSelectedInvoiceMonthKey(mk);
                  setSelectedCommitmentMonthKey(mk);
                }}
                onSelectVault={(vid) => setSelectedVaultId(vid)}
                onAddNewVault={handleAddNewVault}
                onOpenNewCommitment={() => {
                  setOpenCommitmentComposer(true);
                  setActiveTab('commitments');
                }}
                onOpenOnboardingWizard={() => setShowOnboarding(true)}
                onQuickSaveIncome={async (newInc) => {
                  setMonthlyIncome(newInc);
                  await persistSettings(vaultsDraft, newInc, userName);
                }}
                onQuickToggleCommitmentPaid={handleToggleCommitmentPaid}
              />
            )}

            {activeTab === 'commitments' && (
              <CommitmentsTab
                commitmentsData={data.commitments}
                selectedMonthKey={selectedCommitmentMonthKey}
                onSelectMonthKey={setSelectedCommitmentMonthKey}
                openComposerInitially={openCommitmentComposer}
                onClearComposerTrigger={() => setOpenCommitmentComposer(false)}
                onCreateCommitment={handleCreateCommitment}
                onUpdateCommitment={handleUpdateCommitment}
                onTogglePaid={handleToggleCommitmentPaid}
                onDeleteCommitment={handleDeleteCommitment}
              />
            )}

            {activeTab === 'invoices' && (
              <InvoicesTab
                data={data}
                pluggyConfigured={pluggyStatus.configured}
                selectedMonthKey={selectedInvoiceMonthKey}
                onSelectMonthKey={setSelectedInvoiceMonthKey}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'cards' && (
              <CardsTab
                data={data}
                orderedCards={orderedCards}
                pluggyConfigured={pluggyStatus.configured}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'cofrinhos' && (
              <CofrinhosTab
                data={data}
                pluggyConfigured={pluggyStatus.configured}
                vaultsDraft={vaultsDraft}
                selectedVaultId={selectedVaultId}
                onSelectVaultId={setSelectedVaultId}
                hasUnsavedChanges={hasUnsavedChanges}
                isSavingConfig={isSavingConfig}
                savedToast={savedToast}
                monthlyIncome={monthlyIncome}
                onChangeMonthlyIncome={setMonthlyIncome}
                onAddNewVault={handleAddNewVault}
                onUpdateDraftVault={updateDraftVault}
                onPersistSettings={(nv, ni) =>
                  persistSettings(nv ?? vaultsDraft, ni ?? monthlyIncome, userName)
                }
                onDeleteVault={handleDeleteVault}
              />
            )}

            {activeTab === 'dollar' && (
              <DollarTab
                quote={dollarQuote}
                preferences={dollarPreferences}
                purchases={dollarPurchases}
                isLoadingQuote={isLoadingDollarQuote}
                onChangeRange={handleChangeDollarRange}
                onSavePreferences={handleSaveDollarPreferences}
                onAddPurchase={handleAddDollarPurchase}
                onDeletePurchase={handleDeleteDollarPurchase}
              />
            )}

            {activeTab === 'statement' && (
              <StatementTab
                data={data}
                pluggyConfigured={pluggyStatus.configured}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsTab
                data={data}
                pluggyStatus={pluggyStatus}
                userName={userName}
                monthlyIncome={monthlyIncome}
                isSavingConfig={isSavingConfig}
                isSyncing={isSyncing}
                onChangeUserName={setUserName}
                onChangeMonthlyIncome={setMonthlyIncome}
                onPersistProfile={() =>
                  persistSettings(vaultsDraft, monthlyIncome, userName)
                }
                onRefreshBanks={() => refreshDashboard(true)}
                onSavePluggy={async (payload) => {
                  await handleSavePluggy(payload);
                }}
                onClearPluggyBank={handleClearPluggyBank}
                onOpenOnboardingWizard={() => setShowOnboarding(true)}
              />
            )}
          </>
        )}
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenDrawer={() => setMobileDrawerOpen(true)}
        pendingCommitmentsCount={pendingCommitmentsCount}
        dollarTargetHit={dollarTargetHit}
      />

      <HelpModal
        open={showHelpModal}
        onClose={() => setShowHelpModal(false)}
      />

      <OnboardingWizard
        open={showOnboarding}
        initialName={userName}
        initialIncome={monthlyIncome}
        pluggyConfigured={pluggyStatus.configured}
        onSaveProfile={async ({
          userName: nextName,
          monthlyIncome: nextInc,
          onboardingCompleted,
        }) => {
          setUserName(nextName);
          setMonthlyIncome(nextInc);
          await persistSettings(vaultsDraft, nextInc, nextName, onboardingCompleted);
        }}
        onSavePluggy={(payload) => handleSavePluggy(payload)}
        onCreateFirstCommitment={async ({
          title,
          amount,
          kind,
          startMonth,
          totalInstallments,
        }: {
          title: string;
          amount: number;
          kind: CommitmentKind;
          startMonth: string;
          totalInstallments?: number | null;
        }) => {
          await handleCreateCommitment({
            title,
            direction: 'expense',
            category: 'pessoal',
            kind,
            amount,
            startMonth,
            dueDay: null,
            totalInstallments: totalInstallments ?? null,
            endMonth: null,
            counterparty: null,
            notes: null,
          });
        }}
        onClose={() => setShowOnboarding(false)}
      />

      <ToastNotice toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
