'use client';

import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CofrinhoProjectionChart } from '@/components/CofrinhoProjectionChart';
import { InfoTooltip } from '@/components/InfoTooltip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  BANK_BADGE_COLORS,
  BANK_DISPLAY_LABELS,
} from '@/components/ui/constants';
import {
  formatBRL,
  formatBRLRounded,
  formatDateBR,
} from '@/lib/format';
import type {
  CofrinhoVault,
  DashboardPayload,
  VaultInstitutionKey,
} from '@/types/finance';

interface CofrinhosTabProps {
  data: DashboardPayload;
  pluggyConfigured: boolean;
  vaultsDraft: CofrinhoVault[];
  selectedVaultId: string;
  onSelectVaultId: (id: string) => void;
  hasUnsavedChanges: boolean;
  isSavingConfig: boolean;
  savedToast: boolean;
  monthlyIncome: number;
  onChangeMonthlyIncome: (val: number) => void;
  onAddNewVault: () => void;
  onUpdateDraftVault: (
    id: string,
    patch: Partial<CofrinhoVault>,
    autoBumpDateToToday?: boolean
  ) => void;
  onPersistSettings: (
    nextVaults?: CofrinhoVault[],
    nextIncome?: number
  ) => Promise<void>;
  onDeleteVault: (id: string) => Promise<void>;
}

export function CofrinhosTab({
  data,
  pluggyConfigured,
  vaultsDraft,
  selectedVaultId,
  onSelectVaultId,
  hasUnsavedChanges,
  isSavingConfig,
  savedToast,
  monthlyIncome,
  onChangeMonthlyIncome,
  onAddNewVault,
  onUpdateDraftVault,
  onPersistSettings,
  onDeleteVault,
}: CofrinhosTabProps) {
  const [projectionScope, setProjectionScope] = useState<'all' | 'selected'>(
    'selected'
  );
  const [showAdvancedVaultOpts, setShowAdvancedVaultOpts] = useState(false);
  const [editingIncomeInline, setEditingIncomeInline] = useState(false);
  const [showZeroNubankCdbs, setShowZeroNubankCdbs] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const selectedDraftVault =
    vaultsDraft.find((v) => v.id === selectedVaultId) ?? vaultsDraft[0] ?? null;

  const selectedComputedVault =
    data.cofrinhos.vaults.find((v) => v.id === selectedVaultId) ??
    data.cofrinhos.vaults[0] ??
    null;

  return (
    <div className="mt-6 space-y-5">
      {/* 4 Friendly Top KPIs */}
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
            Líquido aprox. (após IR): +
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

        {/* Sobra Livre no Mês (unificada com o Raio-X: Renda + Extras - Cartões - Compromissos - Cofrinhos) */}
        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
          <div className="flex items-center justify-between gap-1 text-[13px] text-[#6D5F58]">
            <span className="flex items-center gap-1.5">
              <span>Sobra Livre no Mês</span>
              <InfoTooltip
                align="right"
                title="Seu fôlego financeiro"
                text="Renda mensal + extras, descontando faturas de cartão, contas/compromissos planejados e o valor que você planeja guardar nos cofrinhos."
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
                onChange={(e) => onChangeMonthlyIncome(Number(e.target.value))}
                className="w-full rounded border border-[#CFB09C] bg-[#FDFBF7] px-2.5 py-1 text-sm tabular-nums"
                placeholder="Sua renda mensal"
              />
              <button
                type="button"
                onClick={async () => {
                  await onPersistSettings(vaultsDraft, monthlyIncome);
                  setEditingIncomeInline(false);
                }}
                className="rounded bg-[#710002] px-2.5 py-1 text-xs font-medium text-[#FAF5EE] cursor-pointer"
              >
                OK
              </button>
            </div>
          ) : (
            <>
              <div
                className={`text-[28px] font-bold tabular-nums mt-1 ${
                  data.monthlyXray.projectedFreeCash >= 0
                    ? 'text-[#261B1A]'
                    : 'text-[#710002]'
                }`}
              >
                {formatBRL(data.monthlyXray.projectedFreeCash)}
              </div>
              <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
                Renda {formatBRLRounded(data.profile.monthlyIncome)} − Cartões −
                Contas − Cofrinhos
              </div>
            </>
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
            onClick={onAddNewVault}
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
                onClick={() => onSelectVaultId(v.id)}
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

      {/* Projection Chart + Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                  text="Mostra mês a mês quanto você terá juntando o valor guardado hoje + o quanto você planeja guardar por mês + os juros do CDI."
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

        {/* Right: Editor */}
        {selectedDraftVault && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onPersistSettings();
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
                    onClick={() => setDeleteConfirmId(selectedDraftVault.id)}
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
                <label className="block text-[#4A3E3A] font-medium mb-1">
                  Nome do objetivo
                </label>
                <input
                  type="text"
                  placeholder="Ex: Viagem, Reserva..."
                  value={selectedDraftVault.name}
                  onChange={(e) =>
                    onUpdateDraftVault(selectedDraftVault.id, {
                      name: e.target.value,
                    })
                  }
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[#4A3E3A] font-medium mb-1">
                  Onde está guardado?
                </label>
                <select
                  value={selectedDraftVault.bank}
                  onChange={(e) => {
                    const bank = e.target.value as VaultInstitutionKey;
                    onUpdateDraftVault(selectedDraftVault.id, {
                      bank,
                      bankLabel: BANK_DISPLAY_LABELS[bank],
                    });
                  }}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
                >
                  <option value="bradesco">Bradesco</option>
                  <option value="nubank">Nubank</option>
                  <option value="mercadopago">Mercado Pago</option>
                  <option value="outro">Outro banco / corretora</option>
                </select>
              </div>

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
                    onUpdateDraftVault(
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
                        onUpdateDraftVault(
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
                    onUpdateDraftVault(selectedDraftVault.id, {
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
                    onUpdateDraftVault(selectedDraftVault.id, {
                      monthlyContributionPlan: Math.max(
                        0,
                        Number(e.target.value)
                      ),
                    })
                  }
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                />
              </div>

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
                      onUpdateDraftVault(selectedDraftVault.id, {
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
                          onUpdateDraftVault(selectedDraftVault.id, {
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

              {selectedDraftVault.bank === 'bradesco' && (
                <div className="sm:col-span-2 rounded-lg border border-[#E5DBD0] bg-[#F5ECE0]/70 p-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedDraftVault.autoLinkBradescoCdb}
                      onChange={(e) =>
                        onUpdateDraftVault(selectedDraftVault.id, {
                          autoLinkBradescoCdb: e.target.checked,
                        })
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#710002]"
                    />
                    <span className="text-[12.5px] leading-snug text-[#3A2D2B]">
                      <strong>Atualizar sozinho pelo extrato do Bradesco</strong>
                      <span className="block text-[11.5px] text-[#6D5F58] mt-0.5">
                        Novos depósitos e resgates de CDB na sua conta corrente conectada serão somados ou descontados automaticamente.
                      </span>
                    </span>
                  </label>
                </div>
              )}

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
                        onUpdateDraftVault(selectedDraftVault.id, {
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

      {/* Histórico Automático Bradesco + CDBs Nubank (exibido quando conectado à Pluggy) */}
      {pluggyConfigured && (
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

            {data.cofrinhos.bradescoMovements.length === 0 ? (
              <p className="text-[12.5px] text-[#8A7B73] py-4">
                Nenhuma movimentação de CDB encontrada recentemente no Bradesco.
              </p>
            ) : (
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
            )}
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
      )}

      <ConfirmDialog
        open={Boolean(deleteConfirmId)}
        title="Excluir este cofrinho?"
        description="Tem certeza que deseja remover este objetivo? Essa ação não afeta o dinheiro real guardado no seu banco."
        onConfirm={async () => {
          if (!deleteConfirmId) return;
          await onDeleteVault(deleteConfirmId);
          setDeleteConfirmId(null);
        }}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
