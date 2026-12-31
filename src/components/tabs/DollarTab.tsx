'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  Calculator,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import { DollarHistoryChart } from '@/components/DollarHistoryChart';
import { InfoTooltip } from '@/components/InfoTooltip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { GlossaryBadge } from '@/components/ui/GlossaryBadge';
import {
  computePlatformQuotes,
  DEFAULT_IOF_INVEST_PCT,
  DEFAULT_IOF_TRAVEL_PCT,
  DOLLAR_PLATFORMS,
} from '@/lib/dollar-platforms';
import {
  formatBRL,
  formatDateBR,
  formatFX,
  formatPct,
  formatUSD,
} from '@/lib/format';
import type {
  DollarPurchaseEntry,
  DollarPurpose,
  DollarQuotePayload,
  DollarRangeKey,
  DollarUserPreferences,
} from '@/types/finance';

interface DollarTabProps {
  quote: DollarQuotePayload | null;
  preferences: DollarUserPreferences;
  purchases: DollarPurchaseEntry[];
  isLoadingQuote: boolean;
  onChangeRange: (range: DollarRangeKey, forceRefresh?: boolean) => Promise<void>;
  onSavePreferences: (patch: Partial<DollarUserPreferences>) => Promise<void>;
  onAddPurchase: (input: {
    purchasedAt: string;
    platform: string;
    usdAmount: number;
    brlTotal?: number;
    effectiveRate?: number;
    notes?: string | null;
  }) => Promise<void>;
  onDeletePurchase: (id: string) => Promise<void>;
}

const RANGE_OPTIONS: Array<{ id: DollarRangeKey; label: string }> = [
  { id: '1D', label: '1D' },
  { id: '5D', label: '5D' },
  { id: '15D', label: '15D' },
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '6M', label: '6M' },
  { id: '1A', label: '1A' },
];

const US_SALES_TAX_PRESETS = [
  { label: 'Sem imposto local (0%)', pct: 0 },
  { label: 'Orlando / Flórida (6,5%)', pct: 6.5 },
  { label: 'Miami (7,0%)', pct: 7.0 },
  { label: 'Nova York (8,875%)', pct: 8.875 },
  { label: 'Califórnia / LA (9,5%)', pct: 9.5 },
];

export function DollarTab({
  quote,
  preferences,
  purchases,
  isLoadingQuote,
  onChangeRange,
  onSavePreferences,
  onAddPurchase,
  onDeletePurchase,
}: DollarTabProps) {
  // Simulador bidirecional
  const [inputMode, setInputMode] = useState<'BRL' | 'USD'>('BRL');
  const [simAmount, setSimAmount] = useState<number>(2000);
  const [purpose, setPurpose] = useState<DollarPurpose>(
    preferences.preferredPurpose ?? 'travel'
  );
  const [editingPlatformId, setEditingPlatformId] = useState<string | null>(null);
  const [draftSpreadStr, setDraftSpreadStr] = useState('');
  const [showCustomIof, setShowCustomIof] = useState(false);

  // Meta de preço-alvo (cotação comercial)
  const [targetInput, setTargetInput] = useState<string>(
    preferences.targetVet ? String(preferences.targetVet) : ''
  );
  const [savingTarget, setSavingTarget] = useState(false);

  // Formulário de nova compra na carteira DCA
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [purchasePlatform, setPurchasePlatform] = useState('Wise');
  const [purchaseUsd, setPurchaseUsd] = useState('');
  const [purchaseVet, setPurchaseVet] = useState('');
  const [purchaseNotes, setPurchaseNotes] = useState('');
  const [savingPurchase, setSavingPurchase] = useState(false);
  const [deletePurchaseTarget, setDeletePurchaseTarget] =
    useState<DollarPurchaseEntry | null>(null);

  // Mini-conversor de etiqueta na viagem
  const [tagPriceUsd, setTagPriceUsd] = useState<number>(50);
  const [usTaxPct, setUsTaxPct] = useState<number>(6.5);

  const commercialRate = quote?.commercialBid ?? 5.65;
  const activeRange = quote?.range ?? '1M';

  const rankedQuotes = useMemo(() => {
    return computePlatformQuotes({
      commercialRate,
      inputMode,
      inputAmount: simAmount,
      purpose,
      customSpreads: preferences.customSpreads,
      customIofTravel: preferences.customIofTravel,
      customIofInvest: preferences.customIofInvest,
    });
  }, [
    commercialRate,
    inputMode,
    simAmount,
    purpose,
    preferences.customSpreads,
    preferences.customIofTravel,
    preferences.customIofInvest,
  ]);

  const bestQuote = useMemo(
    () => rankedQuotes.find((q) => !q.isReference) ?? rankedQuotes[0],
    [rankedQuotes]
  );

  const creditCardQuote = useMemo(
    () =>
      rankedQuotes.find((q) => q.platform.id === 'cartao_credito_br') ??
      rankedQuotes[rankedQuotes.length - 1],
    [rankedQuotes]
  );

  // Estatísticas da Carteira de Dólar (Preço Médio / DCA)
  const walletStats = useMemo(() => {
    const totalUsd = purchases.reduce((s, p) => s + p.usdAmount, 0);
    const totalBrl = purchases.reduce((s, p) => s + p.brlTotal, 0);
    const avgVet = totalUsd > 0 ? totalBrl / totalUsd : 0;
    const currentEquivalentBrl = totalUsd * (bestQuote?.vetPerUsd ?? commercialRate);
    const diffBrl = currentEquivalentBrl - totalBrl;
    return {
      totalUsd,
      totalBrl,
      avgVet,
      currentEquivalentBrl,
      diffBrl,
    };
  }, [purchases, bestQuote, commercialRate]);

  const targetRate = preferences.targetVet;
  const isTargetHit = Boolean(
    targetRate && targetRate > 0 && commercialRate <= targetRate
  );

  async function handlePurposeChange(next: DollarPurpose) {
    setPurpose(next);
    await onSavePreferences({ preferredPurpose: next });
  }

  async function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    setSavingTarget(true);
    try {
      const num = Number(targetInput.replace(',', '.'));
      await onSavePreferences({
        targetVet: Number.isFinite(num) && num > 0 ? num : null,
      });
    } finally {
      setSavingTarget(false);
    }
  }

  async function handleSavePlatformSpread(platformId: string, spreadPct: number) {
    await onSavePreferences({
      customSpreads: {
        ...preferences.customSpreads,
        [platformId]: spreadPct,
      },
    });
    setEditingPlatformId(null);
  }

  async function handleResetAllSpreads() {
    const resetMap: Record<string, number> = {};
    for (const p of DOLLAR_PLATFORMS) {
      resetMap[p.id] = p.defaultSpreadPct;
    }
    await onSavePreferences({
      customSpreads: resetMap,
      customIofTravel: null,
      customIofInvest: null,
    });
  }

  function prefillPurchaseFromBest() {
    if (!bestQuote) return;
    setPurchasePlatform(bestQuote.platform.name);
    setPurchaseUsd(String(bestQuote.usdReceived));
    setPurchaseVet(String(bestQuote.vetPerUsd));
    setShowPurchaseForm(true);
  }

  async function handleCreatePurchase(e: React.FormEvent) {
    e.preventDefault();
    const usd = Number(purchaseUsd);
    const vet = Number(purchaseVet);
    if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(vet) || vet <= 0) {
      return;
    }
    setSavingPurchase(true);
    try {
      await onAddPurchase({
        purchasedAt: purchaseDate,
        platform: purchasePlatform,
        usdAmount: usd,
        effectiveRate: vet,
        brlTotal: Math.round(usd * vet * 100) / 100,
        notes: purchaseNotes.trim() || null,
      });
      setPurchaseUsd('');
      setPurchaseNotes('');
      setShowPurchaseForm(false);
    } finally {
      setSavingPurchase(false);
    }
  }

  // Cálculo da etiqueta na viagem
  const tagWithTaxUsd = tagPriceUsd * (1 + usTaxPct / 100);
  const tagInBestGlobalBrl = tagWithTaxUsd * (bestQuote?.vetPerUsd ?? commercialRate * 1.045);
  const tagInCreditCardBrl =
    tagWithTaxUsd * (creditCardQuote?.vetPerUsd ?? commercialRate * 1.082);

  return (
    <div className="mt-6 space-y-5">
      {/* Top 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Dólar Comercial Agora */}
        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
              <span>Dólar Comercial</span>
              <InfoTooltip
                align="left"
                title="Cotação pura de mercado"
                text="É o preço base do dólar negociado entre bancos (o mesmo que aparece no Google). Ao comprar para viagem ou investir, cada plataforma soma a taxa dela (spread) + IOF."
              />
            </span>
            <button
              type="button"
              onClick={() => onChangeRange(activeRange, true)}
              disabled={isLoadingQuote}
              title="Atualizar cotação agora"
              className="rounded-full p-1 text-[#6D5F58] hover:bg-[#EFE4D6] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingQuote ? 'animate-spin text-[#710002]' : ''}`}
              />
            </button>
          </div>

          <div className="flex items-baseline gap-2.5 mt-1">
            <span className="text-[28px] font-bold text-[#1F1514] tabular-nums">
              {formatFX(commercialRate, 4)}
            </span>
            {quote && (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                  quote.dayChangePct <= 0
                    ? 'bg-[#E3EFE6] text-[#1F5733]'
                    : 'bg-[#710002]/10 text-[#710002]'
                }`}
              >
                {quote.dayChangePct <= 0 ? (
                  <ArrowDownRight className="h-3 w-3" />
                ) : (
                  <ArrowUpRight className="h-3 w-3" />
                )}
                {formatPct(quote.dayChangePct, 2, true)}
              </span>
            )}
          </div>

          <div className="text-[11.5px] text-[#7D6E67] mt-1 tabular-nums">
            Hoje: mín. {formatFX(quote?.dayLow ?? commercialRate, 3)} • máx.{' '}
            {formatFX(quote?.dayHigh ?? commercialRate, 3)}
          </div>
        </div>

        {/* 2. Melhor VET Final Hoje */}
        <div className="rounded-[10px] border border-[#CFB09C] bg-[#FAF5EE] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1 text-[13px] text-[#6D5F58]">
            <span className="flex items-center gap-1.5">
              <span>Melhor Preço Final (VET)</span>
              <InfoTooltip
                title="Quanto você realmente paga"
                text="VET significa Valor Efetivo Total: já soma Dólar Comercial + taxa da plataforma + IOF. É o número real que sai do seu bolso por cada US$ 1,00."
              />
            </span>
            <span className="rounded bg-[#EFE4D6] px-2 py-0.5 text-[10.5px] font-semibold text-[#710002]">
              {bestQuote?.platform.name ?? 'Conta Global'}
            </span>
          </div>

          <div className="text-[28px] font-bold text-[#710002] tabular-nums mt-1">
            {formatFX(bestQuote?.vetPerUsd ?? commercialRate * 1.045, 3)}
          </div>

          <div className="text-[11.5px] text-[#7D6E67] mt-1 tabular-nums">
            Spread {formatPct(bestQuote?.spreadPct ?? 0.9, 2)} + IOF{' '}
            {formatPct(bestQuote?.iofPct ?? 3.5, 1)} • PTAX:{' '}
            {quote?.ptaxAsk ? formatFX(quote.ptaxAsk, 3) : '—'}
          </div>
        </div>

        {/* 3. Termômetro do Período */}
        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[13px] text-[#6D5F58]">
            <span>Média ({activeRange})</span>
            {quote && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                  quote.periodStats.thermometer === 'below_avg'
                    ? 'bg-[#E3EFE6] text-[#1F5733]'
                    : quote.periodStats.thermometer === 'above_avg'
                      ? 'bg-[#710002]/10 text-[#710002]'
                      : 'bg-[#EFE4D6] text-[#5C473C]'
                }`}
              >
                {quote.periodStats.thermometer === 'below_avg'
                  ? 'Abaixo da média'
                  : quote.periodStats.thermometer === 'above_avg'
                    ? 'Acima da média'
                    : 'Na média'}
              </span>
            )}
          </div>

          <div className="text-[26px] font-bold text-[#261B1A] tabular-nums mt-1">
            {formatFX(quote?.periodStats.avg ?? commercialRate, 3)}
          </div>

          <div className="text-[11.5px] text-[#7D6E67] mt-1 tabular-nums">
            Mín. {formatFX(quote?.periodStats.min ?? commercialRate, 2)} • Máx.{' '}
            {formatFX(quote?.periodStats.max ?? commercialRate, 2)}
          </div>
        </div>

        {/* 4. Alerta / Meta de Compra */}
        <form
          onSubmit={handleSaveTarget}
          className={`rounded-[10px] border p-5 flex flex-col justify-between ${
            isTargetHit
              ? 'border-[#2E5238] bg-[#E3EFE6]/55'
              : 'border-[#D8CECA] bg-[#FAF5EE]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="flex items-center gap-1.5 text-[#5C4E48] font-medium">
              <Target className="h-3.5 w-3.5 text-[#710002]" />
              <span>Sua Meta (Dólar Alvo)</span>
            </span>
            {isTargetHit && (
              <span className="rounded-full bg-[#2E5238] text-[#FAF5EE] px-2 py-0.5 text-[10.5px] font-semibold">
                🎉 Bateu a meta!
              </span>
            )}
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            <input
              type="number"
              step="0.01"
              min="1"
              max="15"
              placeholder="Ex.: 5,50"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5 text-[14px] font-semibold tabular-nums"
            />
            <button
              type="submit"
              disabled={savingTarget}
              className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-3 py-1.5 text-[12px] font-medium cursor-pointer shrink-0"
            >
              {savingTarget ? '...' : 'Salvar'}
            </button>
          </div>

          <div className="text-[11.5px] text-[#5C4E48] mt-1.5 tabular-nums">
            {targetRate && targetRate > 0
              ? isTargetHit
                ? `Atual está ${formatFX(targetRate - commercialRate, 2)} abaixo do seu alvo!`
                : `Faltam ${formatFX(commercialRate - targetRate, 2)} para chegar em ${formatFX(targetRate, 2)}`
              : 'Defina um valor para ver a linha verde no gráfico'}
          </div>
        </form>
      </div>

      {/* Interactive Chart Card */}
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-editorial text-[21px] font-medium text-[#261B1A]">
              Evolução do Dólar (USD / BRL)
            </h2>
            <p className="text-[12.5px] text-[#6D5F58] mt-0.5">
              {quote?.periodStats.summaryText ??
                'Selecione uma janela de tempo para analisar se o dólar está caro ou barato.'}
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-[#D8CECA] bg-[#EFE4D6]/60 p-1 gap-0.5">
            {RANGE_OPTIONS.map((opt) => {
              const active = activeRange === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isLoadingQuote}
                  onClick={() => onChangeRange(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-[12px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#710002] text-[#FAF5EE]'
                      : 'text-[#4A3E3A] hover:bg-[#E5D4C0]/70'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <DollarHistoryChart
          data={quote?.history ?? []}
          periodAverage={quote?.periodStats.avg ?? commercialRate}
          targetRate={targetRate}
          height={285}
        />
      </div>

      {/* Main Feature: Simulador & Ranking Comparador de Plataformas */}
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E6DDD4] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#710002]" />
              <h2 className="font-editorial text-[22px] font-medium text-[#261B1A]">
                Onde vale mais a pena comprar dólar hoje?
              </h2>
            </div>
            <p className="text-[13px] text-[#6D5F58] mt-0.5">
              Ranking ordenado do <strong>menor preço final (VET)</strong> ao maior, já somando Dólar Comercial ({formatFX(commercialRate, 4)}) + taxa de cada conta + IOF oficial.
            </p>
          </div>

          {/* Purpose Selector (Travel 3.5% vs Invest 1.1%) */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#D8CECA] bg-[#EFE4D6]/65 p-1 text-[12.5px]">
              <button
                type="button"
                onClick={() => handlePurposeChange('travel')}
                className={`rounded-md px-3 py-1.5 font-medium transition cursor-pointer ${
                  purpose === 'travel'
                    ? 'bg-[#710002] text-[#FAF5EE]'
                    : 'text-[#4A3E3A]'
                }`}
              >
                Viagem / Conta Global (IOF{' '}
                {formatPct(
                  preferences.customIofTravel ?? DEFAULT_IOF_TRAVEL_PCT,
                  1
                )}
                )
              </button>
              <button
                type="button"
                onClick={() => handlePurposeChange('invest')}
                className={`rounded-md px-3 py-1.5 font-medium transition cursor-pointer ${
                  purpose === 'invest'
                    ? 'bg-[#710002] text-[#FAF5EE]'
                    : 'text-[#4A3E3A]'
                }`}
              >
                Investir no Exterior (IOF{' '}
                {formatPct(
                  preferences.customIofInvest ?? DEFAULT_IOF_INVEST_PCT,
                  1
                )}
                )
              </button>
            </div>
          </div>
        </div>

        {/* Simulator Controls (BRL <-> USD) */}
        <div className="rounded-xl border border-[#E2D5C7] bg-[#F5ECE0]/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <button
              type="button"
              onClick={() => {
                setInputMode((prev) => {
                  const next = prev === 'BRL' ? 'USD' : 'BRL';
                  setSimAmount(next === 'BRL' ? 2000 : 500);
                  return next;
                });
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#CFB09C] bg-[#FAF5EE] hover:bg-[#EFE4D6] px-3.5 py-2.5 text-[13px] font-semibold text-[#710002] cursor-pointer shrink-0"
            >
              <ArrowLeftRight className="h-4 w-4" />
              {inputMode === 'BRL'
                ? 'Simulando em Reais (R$)'
                : 'Simulando em Dólares (US$)'}
            </button>

            <div className="flex-1 max-w-xs">
              <label className="block text-[11.5px] font-medium text-[#5C4E48] mb-0.5">
                {inputMode === 'BRL'
                  ? 'Quanto você quer converter (R$):'
                  : 'Quantos dólares você quer receber (US$):'}
              </label>
              <input
                type="number"
                min="1"
                step="50"
                value={simAmount}
                onChange={(e) => setSimAmount(Math.max(1, Number(e.target.value)))}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-1.5 text-[16px] font-bold tabular-nums"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[12px]">
              {(inputMode === 'BRL'
                ? [500, 1000, 2500, 5000, 10000]
                : [100, 250, 500, 1000, 2000]
              ).map((presetVal) => (
                <button
                  key={presetVal}
                  type="button"
                  onClick={() => setSimAmount(presetVal)}
                  className={`rounded-md px-2.5 py-1 font-medium tabular-nums cursor-pointer ${
                    simAmount === presetVal
                      ? 'bg-[#261B1A] text-[#FAF5EE]'
                      : 'border border-[#D8CECA] bg-[#FAF5EE] text-[#4A3E3A] hover:bg-[#EFE4D6]'
                  }`}
                >
                  {inputMode === 'BRL'
                    ? `R$ ${presetVal.toLocaleString('pt-BR')}`
                    : `US$ ${presetVal.toLocaleString('pt-BR')}`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-[12px]">
            <button
              type="button"
              onClick={() => setShowCustomIof((v) => !v)}
              className="underline text-[#5C4E48] hover:text-[#261B1A] cursor-pointer"
            >
              Ajustar IOF
            </button>
            <button
              type="button"
              onClick={handleResetAllSpreads}
              className="inline-flex items-center gap-1 underline text-[#6D5F58] hover:text-[#710002] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Restaurar taxas padrão
            </button>
          </div>
        </div>

        {showCustomIof && (
          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4 flex flex-wrap items-end gap-4 text-[12.5px]">
            <div>
              <label className="block font-medium text-[#4A3E3A] mb-1">
                IOF Viagem / Conta Global (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="25"
                defaultValue={preferences.customIofTravel ?? DEFAULT_IOF_TRAVEL_PCT}
                onBlur={(e) =>
                  onSavePreferences({ customIofTravel: Number(e.target.value) })
                }
                className="w-28 rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-[#4A3E3A] mb-1">
                IOF Investimentos (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="25"
                defaultValue={preferences.customIofInvest ?? DEFAULT_IOF_INVEST_PCT}
                onBlur={(e) =>
                  onSavePreferences({ customIofInvest: Number(e.target.value) })
                }
                className="w-28 rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5 tabular-nums"
              />
            </div>
            <span className="text-[#7D6E67]">
              Útil caso o governo altere as alíquotas de IOF por decreto.
            </span>
          </div>
        )}

        {/* Ranked Platform Cards (Responsive: clear on both mobile and desktop!) */}
        <div className="space-y-3">
          {rankedQuotes.map((item, idx) => {
            const isEditing = editingPlatformId === item.platform.id;

            return (
              <div
                key={item.platform.id}
                className={`rounded-xl border p-4 transition ${
                  item.isBestOption
                    ? 'border-[#710002] bg-[#F5EBE0]/85 ring-1 ring-[#710002]/25'
                    : item.isReference
                      ? 'border-[#E6DDD4] bg-[#F7F1E8]/60 opacity-90'
                      : 'border-[#E2D8CE] bg-[#FDF9F3] hover:border-[#CFB09C]'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  {/* Left: Rank + Name + Tiers + Note */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center justify-center h-6 min-w-[24px] px-1.5 rounded-full text-[11.5px] font-bold tabular-nums ${
                          item.isBestOption
                            ? 'bg-[#710002] text-[#FAF5EE]'
                            : item.isReference
                              ? 'bg-[#D8CECA] text-[#4A3E3A]'
                              : 'bg-[#EFE4D6] text-[#5C473C]'
                        }`}
                      >
                        #{idx + 1}
                      </span>

                      <span className="font-semibold text-[15.5px] text-[#261B1A]">
                        {item.platform.name}
                      </span>

                      <span className="rounded border border-[#D8CECA] bg-[#FAF5EE] px-2 py-0.5 text-[11px] font-medium text-[#5C473C]">
                        {item.platform.badge}
                      </span>

                      {item.isBestOption && (
                        <span className="rounded-full bg-[#2E5238] text-[#FAF5EE] px-2.5 py-0.5 text-[11px] font-semibold">
                          Melhor custo-benefício
                        </span>
                      )}
                    </div>

                    <p className="text-[12px] text-[#6D5F58] mt-1">
                      {item.platform.highlightNote}
                      {item.platform.weekendWarning && (
                        <span className="text-[#710002] font-medium ml-1">
                          • {item.platform.weekendWarning}
                        </span>
                      )}
                    </p>

                    {/* Tier Quick Selector (e.g. Nomad Pass Nível 1..5, Inter Black, C6 Carbon) */}
                    {item.platform.tiers && item.platform.tiers.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-[#7D6E67] font-medium">Seu nível:</span>
                        {item.platform.tiers.map((tier) => {
                          const activeTier =
                            Math.abs(item.spreadPct - tier.spreadPct) < 0.01;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() =>
                                handleSavePlatformSpread(
                                  item.platform.id,
                                  tier.spreadPct
                                )
                              }
                              className={`rounded px-2 py-0.5 font-medium transition cursor-pointer ${
                                activeTier
                                  ? 'bg-[#710002] text-[#FAF5EE]'
                                  : 'border border-[#D8CECA] bg-[#FAF5EE] text-[#4A3E3A] hover:bg-[#EFE4D6]'
                              }`}
                            >
                              {tier.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: Spread + VET + Final Result + Savings */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:gap-5 items-center pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E6DDD4] tabular-nums shrink-0">
                    {/* Taxa / Spread (editável inline!) */}
                    <div>
                      <div className="text-[11px] text-[#7D6E67]">
                        Spread + IOF
                      </div>
                      {isEditing ? (
                        <div className="flex items-center gap-1 mt-0.5">
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            max="20"
                            value={draftSpreadStr}
                            onChange={(e) => setDraftSpreadStr(e.target.value)}
                            className="w-16 rounded border border-[#710002] bg-[#FDFBF7] px-1.5 py-0.5 text-[12px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleSavePlatformSpread(
                                item.platform.id,
                                Math.max(0, Number(draftSpreadStr) || 0)
                              )
                            }
                            className="rounded bg-[#710002] text-[#FAF5EE] p-1 cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="text-[13px] font-medium text-[#3A2D2B] flex items-center gap-1">
                          <span>
                            {formatPct(item.spreadPct, 2)} + {formatPct(item.iofPct, 1)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPlatformId(item.platform.id);
                              setDraftSpreadStr(String(item.spreadPct));
                            }}
                            title="Personalizar taxa de spread desta plataforma"
                            className="text-[#8A7B73] hover:text-[#710002] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* VET Final */}
                    <div>
                      <div className="text-[11px] text-[#7D6E67]">
                        Preço Final (VET)
                      </div>
                      <div className="text-[15px] font-bold text-[#261B1A]">
                        {formatFX(item.vetPerUsd, 3)}
                      </div>
                    </div>

                    {/* Valor Recebido / Custo Total */}
                    <div>
                      <div className="text-[11px] text-[#7D6E67]">
                        {inputMode === 'BRL' ? 'Você recebe' : 'Você paga'}
                      </div>
                      <div
                        className={`text-[16px] font-bold ${
                          item.isBestOption ? 'text-[#710002]' : 'text-[#261B1A]'
                        }`}
                      >
                        {inputMode === 'BRL'
                          ? formatUSD(item.usdReceived)
                          : formatBRL(item.brlTotal)}
                      </div>
                    </div>

                    {/* Economia vs Cartão */}
                    <div className="text-right">
                      <div className="text-[11px] text-[#7D6E67]">
                        vs. Cartão BR
                      </div>
                      {item.savingsVsCreditCardBrl > 0.5 ? (
                        <span className="inline-block rounded-md bg-[#E3EFE6] px-2 py-0.5 text-[12px] font-semibold text-[#1F5733]">
                          Economiza {formatBRL(item.savingsVsCreditCardBrl)}
                        </span>
                      ) : item.savingsVsCreditCardBrl < -0.5 ? (
                        <span className="inline-block rounded-md bg-[#710002]/10 px-2 py-0.5 text-[12px] font-medium text-[#710002]">
                          +{formatBRL(Math.abs(item.savingsVsCreditCardBrl))} caro
                        </span>
                      ) : (
                        <span className="text-[12px] text-[#7D6E67]">
                          Referência
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[11.5px] text-[#8A7B73] leading-relaxed">
          * Os spreads exibidos são médias de referência de cada instituição e podem variar conforme seu nível/relacionamento ou promoções do dia. Clique no ícone de lápis em qualquer linha para salvar a taxa exata do seu aplicativo.
        </p>
      </div>

      {/* Bottom 2 Tools: Carteira de Dólares Comprados (Preço Médio) + Conversor de Etiqueta na Viagem */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left (7 cols): Minha Carteira de Dólar & Preço Médio */}
        <div className="lg:col-span-7 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#710002]" />
                <h3 className="font-editorial text-[20px] font-medium">
                  Meus Dólares Comprados (Preço Médio)
                </h3>
              </div>
              <p className="text-[12.5px] text-[#6D5F58] mt-0.5">
                Registre cada remessa que você fizer aos poucos para saber seu custo médio real por dólar.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prefillPurchaseFromBest}
                className="rounded-md border border-[#CFB09C] bg-[#EFE4D6]/70 hover:bg-[#E5D4C0] px-3 py-1.5 text-[12px] font-medium text-[#5C473C] cursor-pointer"
              >
                Usar simulação acima
              </button>
              <button
                type="button"
                onClick={() => setShowPurchaseForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-3 py-1.5 text-[12.5px] font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Registrar compra
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
            <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-3.5">
              <div className="text-[11.5px] text-[#7D6E67]">Guardado em Dólar</div>
              <div className="text-[20px] font-bold text-[#261B1A] mt-0.5">
                {formatUSD(walletStats.totalUsd)}
              </div>
            </div>
            <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-3.5">
              <div className="text-[11.5px] text-[#7D6E67]">Seu Preço Médio (VET)</div>
              <div className="text-[20px] font-bold text-[#710002] mt-0.5">
                {walletStats.totalUsd > 0 ? formatFX(walletStats.avgVet, 3) : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-3.5">
              <div className="text-[11.5px] text-[#7D6E67]">Total Pago em Reais</div>
              <div className="text-[20px] font-bold text-[#261B1A] mt-0.5">
                {formatBRL(walletStats.totalBrl)}
              </div>
              {walletStats.totalUsd > 0 && (
                <div
                  className={`text-[11px] font-medium mt-0.5 ${
                    walletStats.diffBrl >= 0 ? 'text-[#1F5733]' : 'text-[#710002]'
                  }`}
                >
                  {walletStats.diffBrl >= 0
                    ? `Economizou ${formatBRL(walletStats.diffBrl)} vs. hoje`
                    : `${formatBRL(Math.abs(walletStats.diffBrl))} acima da cotação de hoje`}
                </div>
              )}
            </div>
          </div>

          {showPurchaseForm && (
            <form
              onSubmit={handleCreatePurchase}
              className="rounded-xl border border-[#CFB09C] bg-[#F5ECE0]/80 p-4 space-y-3 text-[13px]"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-[#4A3E3A] mb-1">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A3E3A] mb-1">
                    Onde comprou
                  </label>
                  <select
                    value={purchasePlatform}
                    onChange={(e) => setPurchasePlatform(e.target.value)}
                    className="w-full rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5"
                  >
                    {DOLLAR_PLATFORMS.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#4A3E3A] mb-1">
                    Valor (US$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="Ex.: 200"
                    value={purchaseUsd}
                    onChange={(e) => setPurchaseUsd(e.target.value)}
                    className="w-full rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A3E3A] mb-1">
                    VET pago (R$/US$)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="1"
                    required
                    placeholder="Ex.: 5,84"
                    value={purchaseVet}
                    onChange={(e) => setPurchaseVet(e.target.value)}
                    className="w-full rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5 tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <input
                  type="text"
                  placeholder="Observação opcional (ex.: Viagem fim de ano)"
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                  className="flex-1 rounded border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  disabled={savingPurchase}
                  className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-4 py-1.5 font-medium cursor-pointer"
                >
                  {savingPurchase ? 'Salvando...' : 'Salvar compra'}
                </button>
              </div>
            </form>
          )}

          {purchases.length === 0 ? (
            <p className="text-[12.5px] text-[#7D6E67] py-4 text-center">
              Nenhuma compra de dólar anotada ainda. Clique em <strong>Registrar compra</strong> quando fizer um câmbio.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE0D5] text-[13px] tabular-nums max-h-[230px] overflow-y-auto pr-1">
              {purchases.map((p) => (
                <div
                  key={p.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#261B1A]">
                      {formatUSD(p.usdAmount)}{' '}
                      <span className="font-normal text-[#6D5F58]">
                        via {p.platform}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#8A7B73]">
                      {formatDateBR(p.purchasedAt)} • VET {formatFX(p.effectiveRate, 3)}
                      {p.notes ? ` • ${p.notes}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-semibold text-[#3A2D2B]">
                      {formatBRL(p.brlTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeletePurchaseTarget(p)}
                      className="rounded p-1 text-[#8A7B73] hover:text-[#710002] hover:bg-[#EFE4D6] cursor-pointer"
                      title="Remover compra"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right (5 cols): Conversor Rápido de Etiqueta na Viagem */}
        <div className="lg:col-span-5 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#710002]" />
                <h3 className="font-editorial text-[20px] font-medium">
                  Quanto custa isso na viagem?
                </h3>
              </div>
              <p className="text-[12.5px] text-[#6D5F58] mt-0.5">
                Nos EUA, o imposto do estado (<em>Sales Tax</em>) é somado só no caixa. Simule o preço real de qualquer produto em reais:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
              <div>
                <label className="block font-medium text-[#4A3E3A] mb-1">
                  Preço na etiqueta (US$)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={tagPriceUsd}
                  onChange={(e) => setTagPriceUsd(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 text-[15px] font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block font-medium text-[#4A3E3A] mb-1">
                  Imposto local (Sales Tax)
                </label>
                <select
                  value={usTaxPct}
                  onChange={(e) => setUsTaxPct(Number(e.target.value))}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-2 text-[13px]"
                >
                  {US_SALES_TAX_PRESETS.map((st) => (
                    <option key={st.label} value={st.pct}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2D5C7] bg-[#FDF9F3] p-4 space-y-2.5 tabular-nums text-[13.5px]">
              <div className="flex items-center justify-between text-[12.5px] text-[#6D5F58]">
                <span>Total no caixa em dólar (com imposto):</span>
                <strong className="text-[#261B1A]">
                  {formatUSD(tagWithTaxUsd)}
                </strong>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#EAE0D5]">
                <span className="font-medium text-[#261B1A]">
                  Na melhor Conta Global ({bestQuote?.platform.name}):
                </span>
                <strong className="text-[18px] text-[#710002]">
                  {formatBRL(tagInBestGlobalBrl)}
                </strong>
              </div>

              <div className="flex items-center justify-between text-[12.5px] text-[#6D5F58]">
                <span>No Cartão de Crédito Brasileiro:</span>
                <span>{formatBRL(tagInCreditCardBrl)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-[#E3EFE6]/70 border border-[#BFD1C2] px-3.5 py-2.5 text-[12.5px] text-[#1F5733] flex items-center gap-2 tabular-nums">
            <Calculator className="h-4 w-4 shrink-0" />
            <span>
              Você economiza{' '}
              <strong>
                {formatBRL(Math.max(0, tagInCreditCardBrl - tagInBestGlobalBrl))}
              </strong>{' '}
              nesta compra usando conta global em vez do cartão tradicional.
            </span>
          </div>
        </div>
      </div>

      {/* Educational Glossary */}
      <GlossaryBadge
        title="Dúvidas sobre Dólar, Spread, PTAX ou VET? Clique para ver a explicação simples"
        items={[
          {
            term: 'VET (Valor Efetivo Total)',
            simpleExplanation:
              'É o único número que realmente importa na hora de comparar: mostra exatamente quantos reais saem do seu bolso para cada US$ 1,00 que chega na sua conta, já com todas as taxas e impostos.',
          },
          {
            term: 'Spread (Taxa da Plataforma)',
            simpleExplanation:
              'É a margem cobrada pelo banco ou corretora em cima do dólar comercial. Contas globais costumam cobrar entre 0,75% e 2%, enquanto cartões de crédito comuns cobram de 4% a 6%.',
          },
          {
            term: 'IOF (Imposto Federal)',
            simpleExplanation:
              'Imposto obrigatório do governo nas operações de câmbio. Hoje é de 3,5% para contas globais de viagem e cartões internacionais, e 1,1% para remessas exclusivas de investimento no exterior.',
          },
          {
            term: 'Dólar Comercial vs. PTAX',
            simpleExplanation:
              'O Comercial muda a cada minuto durante o pregão. A PTAX é uma média oficial calculada pelo Banco Central 4 vezes ao dia e usada pelos bancos como base para fechar faturas.',
          },
        ]}
      />

      <ConfirmDialog
        open={Boolean(deletePurchaseTarget)}
        title="Remover compra da carteira?"
        description={
          deletePurchaseTarget
            ? `Deseja excluir o registro de ${formatUSD(deletePurchaseTarget.usdAmount)} (${deletePurchaseTarget.platform})?`
            : ''
        }
        onConfirm={async () => {
          if (!deletePurchaseTarget) return;
          await onDeletePurchase(deletePurchaseTarget.id);
          setDeletePurchaseTarget(null);
        }}
        onCancel={() => setDeletePurchaseTarget(null)}
      />
    </div>
  );
}
