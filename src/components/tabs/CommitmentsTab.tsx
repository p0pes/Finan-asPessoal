'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck2,
  Check,
  Pencil,
  Plus,
  Repeat,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import { InfoTooltip } from '@/components/InfoTooltip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { COMMITMENT_CATEGORY_META } from '@/components/ui/constants';
import { EmptyState } from '@/components/ui/EmptyState';
import { addMonths, formatFullMonth } from '@/lib/finance-engine';
import { formatBRL } from '@/lib/format';
import type {
  CommitmentCategory,
  CommitmentDirection,
  CommitmentKind,
  DashboardPayload,
  MonthlyCommitmentOccurrence,
  PlannedCommitment,
} from '@/types/finance';

export interface CommitmentFormInput {
  title: string;
  direction: CommitmentDirection;
  category: CommitmentCategory;
  kind: CommitmentKind;
  amount: number;
  startMonth: string;
  dueDay: number | null;
  totalInstallments: number | null;
  endMonth: string | null;
  counterparty: string | null;
  notes: string | null;
}

interface CommitmentsTabProps {
  commitmentsData: DashboardPayload['commitments'];
  selectedMonthKey: string;
  onSelectMonthKey: (mk: string) => void;
  openComposerInitially?: boolean;
  onClearComposerTrigger?: () => void;
  onCreateCommitment: (input: CommitmentFormInput) => Promise<void>;
  onUpdateCommitment: (id: string, input: CommitmentFormInput) => Promise<void>;
  onTogglePaid: (id: string, monthKey: string, nextPaid: boolean) => Promise<void>;
  onDeleteCommitment: (id: string) => Promise<void>;
}

type FilterMode =
  | 'all'
  | 'pending'
  | 'paid'
  | 'installment'
  | 'recurring'
  | 'income';

export function CommitmentsTab({
  commitmentsData,
  selectedMonthKey,
  onSelectMonthKey,
  openComposerInitially = false,
  onClearComposerTrigger,
  onCreateCommitment,
  onUpdateCommitment,
  onTogglePaid,
  onDeleteCommitment,
}: CommitmentsTabProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showForm, setShowForm] = useState(openComposerInitially);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form state
  const defaultStartMonth =
    selectedMonthKey || commitmentsData.referenceMonthKey || new Date().toISOString().slice(0, 7);
  const [title, setTitle] = useState('');
  const [direction, setDirection] = useState<CommitmentDirection>('expense');
  const [category, setCategory] = useState<CommitmentCategory>('pessoal');
  const [kind, setKind] = useState<CommitmentKind>('once');
  const [amountStr, setAmountStr] = useState('');
  const [startMonth, setStartMonth] = useState(defaultStartMonth);
  const [dueDayStr, setDueDayStr] = useState('');
  const [installmentsStr, setInstallmentsStr] = useState('3');
  const [endMonth, setEndMonth] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  React.useEffect(() => {
    if (openComposerInitially) {
      openNewForm();
      onClearComposerTrigger?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openComposerInitially]);

  const activeMonth = useMemo(() => {
    return (
      commitmentsData.months.find((m) => m.monthKey === selectedMonthKey) ??
      commitmentsData.months.find(
        (m) => m.monthKey === commitmentsData.referenceMonthKey
      ) ??
      commitmentsData.months[0] ??
      null
    );
  }, [commitmentsData, selectedMonthKey]);

  const filteredOccurrences = useMemo<MonthlyCommitmentOccurrence[]>(() => {
    if (!activeMonth) return [];
    return activeMonth.occurrences.filter((occ) => {
      if (filterMode === 'pending') return !occ.isPaid;
      if (filterMode === 'paid') return occ.isPaid;
      if (filterMode === 'installment') return occ.kind === 'installment';
      if (filterMode === 'recurring') return occ.kind === 'recurring';
      if (filterMode === 'income') return occ.direction === 'income';
      return true;
    });
  }, [activeMonth, filterMode]);

  function openNewForm(preset?: {
    title?: string;
    direction?: CommitmentDirection;
    category?: CommitmentCategory;
    kind?: CommitmentKind;
  }) {
    setEditingId(null);
    setTitle(preset?.title ?? '');
    setDirection(preset?.direction ?? 'expense');
    setCategory(preset?.category ?? 'pessoal');
    setKind(preset?.kind ?? 'once');
    setAmountStr('');
    setStartMonth(activeMonth?.monthKey ?? defaultStartMonth);
    setDueDayStr('');
    setInstallmentsStr('3');
    setEndMonth('');
    setCounterparty('');
    setNotes('');
    setFormError(null);
    setShowForm(true);
  }

  function openEditForm(commitmentId: string) {
    const found: PlannedCommitment | undefined = commitmentsData.items.find(
      (i) => i.id === commitmentId
    );
    if (!found) return;
    setEditingId(found.id);
    setTitle(found.title);
    setDirection(found.direction);
    setCategory(found.category);
    setKind(found.kind);
    setAmountStr(String(found.amount));
    setStartMonth(found.startMonth);
    setDueDayStr(found.dueDay ? String(found.dueDay) : '');
    setInstallmentsStr(String(found.totalInstallments ?? 3));
    setEndMonth(found.endMonth ?? '');
    setCounterparty(found.counterparty ?? '');
    setNotes(found.notes ?? '');
    setFormError(null);
    setShowForm(true);
  }

  const humanPreview = useMemo(() => {
    const val = Number(amountStr);
    if (!Number.isFinite(val) || val <= 0 || !/^\d{4}-\d{2}$/.test(startMonth)) {
      return null;
    }
    const verb = direction === 'income' ? 'Vai somar na sua entrada' : 'Vai entrar nas contas';
    const startLabel = formatFullMonth(startMonth);

    if (kind === 'once') {
      return `${verb} ${formatBRL(val)} somente em ${startLabel}.`;
    }

    if (kind === 'installment') {
      const n = Math.max(2, Math.min(120, Math.round(Number(installmentsStr) || 2)));
      const lastLabel = formatFullMonth(addMonths(startMonth, n - 1));
      return `${verb} ${formatBRL(val)}/mês durante ${n} meses (${startLabel} até ${lastLabel}) — Total: ${formatBRL(val * n)}.`;
    }

    if (endMonth && /^\d{4}-\d{2}$/.test(endMonth) && endMonth >= startMonth) {
      return `${verb} ${formatBRL(val)} todo mês, de ${startLabel} até ${formatFullMonth(endMonth)}.`;
    }
    return `${verb} ${formatBRL(val)} todo mês a partir de ${startLabel} (conta fixa).`;
  }, [amountStr, direction, kind, startMonth, installmentsStr, endMonth]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const amount = Number(amountStr);
    if (!title.trim()) {
      setFormError('Digite uma descrição (ex.: Devolver empréstimo, Academia...).');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Informe um valor maior que zero.');
      return;
    }

    const payload: CommitmentFormInput = {
      title: title.trim(),
      direction,
      category: direction === 'income' && category === 'pessoal' ? 'renda_extra' : category,
      kind,
      amount,
      startMonth,
      dueDay: dueDayStr ? Math.min(31, Math.max(1, Number(dueDayStr))) : null,
      totalInstallments:
        kind === 'installment'
          ? Math.max(2, Math.min(120, Math.round(Number(installmentsStr) || 2)))
          : null,
      endMonth: kind === 'recurring' && endMonth ? endMonth : null,
      counterparty: counterparty.trim() || null,
      notes: notes.trim() || null,
    };

    setIsSubmitting(true);
    try {
      if (editingId) {
        await onUpdateCommitment(editingId, payload);
      } else {
        await onCreateCommitment(payload);
        onSelectMonthKey(startMonth);
      }
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao salvar compromisso.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await onDeleteCommitment(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      {/* 4 Top KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
          <div className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
            <span>Falta Pagar ({activeMonth?.monthLabel ?? 'Mês'})</span>
            <InfoTooltip
              align="left"
              title="Contas pendentes neste mês"
              text="Soma dos compromissos deste mês que você ainda não marcou como pagos. Assim que marcar como Pago, o valor sai desta conta."
            />
          </div>
          <div className="text-[28px] font-bold text-[#710002] tabular-nums mt-1">
            {formatBRL(activeMonth?.expensesPending ?? 0)}
          </div>
          <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
            Já pago neste mês: {formatBRL(activeMonth?.expensesPaid ?? 0)}
          </div>
        </div>

        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
          <div className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
            <span>Gastos Fixos / Mês</span>
            <InfoTooltip
              title="Contas que repetem todo mês"
              text="Soma das contas cadastradas como 'Fixo todo mês' (ex.: aluguel, academia, internet, streaming no Pix)."
            />
          </div>
          <div className="text-[28px] font-bold text-[#261B1A] tabular-nums mt-1">
            {formatBRL(commitmentsData.recurringMonthlyExpenses)}
          </div>
          <div className="text-[12px] text-[#7D6E67] mt-1">
            Base mensal recorrente fora dos cartões
          </div>
        </div>

        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
          <div className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
            <span>Total em 12 Meses</span>
            <InfoTooltip
              title="Visão de 1 ano"
              text="Soma de todos os compromissos únicos, parcelas e contas fixas previstos para os próximos 12 meses."
            />
          </div>
          <div className="text-[28px] font-bold text-[#261B1A] tabular-nums mt-1">
            {formatBRL(commitmentsData.next12MonthsExpensesTotal)}
          </div>
          <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
            {commitmentsData.items.filter((i) => i.direction === 'expense').length}{' '}
            compromissos ativos
          </div>
        </div>

        <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5">
          <div className="flex items-center gap-1.5 text-[13px] text-[#6D5F58]">
            <span>A Receber ({activeMonth?.monthLabel ?? 'Mês'})</span>
            <InfoTooltip
              align="right"
              title="Entradas extras previstas"
              text="Valores que você tem para receber neste mês (ex.: alguém vai te devolver um empréstimo, freela, bônus)."
            />
          </div>
          <div className="text-[28px] font-bold text-[#2E5238] tabular-nums mt-1">
            +{formatBRL(activeMonth?.incomesTotal ?? 0)}
          </div>
          <div className="text-[12px] text-[#7D6E67] mt-1 tabular-nums">
            Já recebido: {formatBRL(activeMonth?.incomesReceived ?? 0)}
          </div>
        </div>
      </div>

      {/* Quick Presets + Add Button Bar */}
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-editorial text-[20px] font-medium text-[#261B1A]">
            Adicionar conta ou compromisso
          </h2>
          <p className="text-[12.5px] text-[#6D5F58] mt-0.5">
            Escolha um modelo pronto abaixo ou clique em <strong>Novo compromisso</strong>:
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2 text-[12px]">
            <button
              type="button"
              onClick={() =>
                openNewForm({
                  title: 'Devolver dinheiro emprestado',
                  direction: 'expense',
                  category: 'emprestimo',
                  kind: 'once',
                })
              }
              className="rounded-full border border-[#CFB09C] bg-[#EFE4D6]/70 hover:bg-[#E5D4C0] px-3 py-1 font-medium text-[#5C473C] cursor-pointer"
            >
              + Devolver empréstimo
            </button>
            <button
              type="button"
              onClick={() =>
                openNewForm({
                  title: '',
                  direction: 'expense',
                  category: 'moradia',
                  kind: 'recurring',
                })
              }
              className="rounded-full border border-[#CFB09C] bg-[#EFE4D6]/70 hover:bg-[#E5D4C0] px-3 py-1 font-medium text-[#5C473C] cursor-pointer"
            >
              + Conta fixa todo mês
            </button>
            <button
              type="button"
              onClick={() =>
                openNewForm({
                  title: '',
                  direction: 'expense',
                  category: 'boleto',
                  kind: 'installment',
                })
              }
              className="rounded-full border border-[#CFB09C] bg-[#EFE4D6]/70 hover:bg-[#E5D4C0] px-3 py-1 font-medium text-[#5C473C] cursor-pointer"
            >
              + Parcelado fora do cartão
            </button>
            <button
              type="button"
              onClick={() =>
                openNewForm({
                  title: '',
                  direction: 'income',
                  category: 'renda_extra',
                  kind: 'once',
                })
              }
              className="rounded-full border border-[#BFD1C2] bg-[#E3EFE6]/70 hover:bg-[#D3E5D8] px-3 py-1 font-medium text-[#1F5733] cursor-pointer"
            >
              + Valor a receber / Extra
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openNewForm()}
          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-4 py-2.5 text-[13.5px] font-medium transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Novo compromisso</span>
        </button>
      </div>

      {/* Collapsible Guided Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-[12px] border-2 border-[#CFB09C] bg-[#FAF5EE] p-6 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E6DDD4] pb-3">
            <h3 className="font-editorial text-[21px] font-medium text-[#261B1A]">
              {editingId ? 'Editar compromisso' : 'Novo compromisso planejado'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="rounded-full p-1 text-[#6D5F58] hover:bg-[#EFE4D6] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {formError && (
            <div className="rounded-lg border border-[#710002]/30 bg-[#710002]/5 px-3.5 py-2.5 text-[13px] text-[#710002]">
              {formError}
            </div>
          )}

          {/* Tipo: Saída vs Entrada Extra */}
          <div className="inline-flex rounded-lg border border-[#D8CECA] bg-[#EFE4D6]/60 p-1 text-[13px]">
            <button
              type="button"
              onClick={() => setDirection('expense')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 font-medium transition cursor-pointer ${
                direction === 'expense'
                  ? 'bg-[#710002] text-[#FAF5EE]'
                  : 'text-[#4A3E3A]'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Conta / Valor a pagar
            </button>
            <button
              type="button"
              onClick={() => {
                setDirection('income');
                setCategory('renda_extra');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 font-medium transition cursor-pointer ${
                direction === 'income'
                  ? 'bg-[#2E5238] text-[#FAF5EE]'
                  : 'text-[#4A3E3A]'
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" />
              Valor a receber / Renda extra
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 text-[13.5px]">
            <div className="lg:col-span-5">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                O que é? (Descrição)
              </label>
              <input
                type="text"
                required
                placeholder="Ex.: Devolver dinheiro emprestado, Aluguel..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                {kind === 'installment' ? 'Valor de cada parcela (R$)' : 'Valor (R$)'}
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                placeholder="Ex.: 30,00"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-semibold tabular-nums"
              />
            </div>

            <div className="lg:col-span-4">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                Como se repete?
              </label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as CommitmentKind)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
              >
                <option value="once">Pagamento único (só 1 mês)</option>
                <option value="installment">Parcelado (desconta em vários meses)</option>
                <option value="recurring">Fixo todo mês (aluguel, internet...)</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                {kind === 'once' ? 'Em qual mês?' : 'Mês da 1ª cobrança'}
              </label>
              <input
                type="month"
                required
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
              />
            </div>

            {kind === 'installment' && (
              <div className="lg:col-span-3">
                <label className="block font-medium text-[#3A2D2B] mb-1">
                  Quantas parcelas?
                </label>
                <input
                  type="number"
                  min="2"
                  max="120"
                  required
                  value={installmentsStr}
                  onChange={(e) => setInstallmentsStr(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                />
              </div>
            )}

            {kind === 'recurring' && (
              <div className="lg:col-span-3">
                <label className="block font-medium text-[#3A2D2B] mb-1">
                  Até qual mês? (opcional)
                </label>
                <input
                  type="month"
                  value={endMonth}
                  onChange={(e) => setEndMonth(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                />
              </div>
            )}

            <div className="lg:col-span-2">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                Dia venc. (opc.)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                placeholder="Ex.: 10"
                value={dueDayStr}
                onChange={(e) => setDueDayStr(e.target.value)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommitmentCategory)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
              >
                {Object.entries(COMMITMENT_CATEGORY_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-4">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                Com quem? (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex.: João, Imobiliária, SmartFit..."
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
              />
            </div>

            <div className="lg:col-span-8">
              <label className="block font-medium text-[#3A2D2B] mb-1">
                Observação curta (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex.: Pagar via Pix chave celular..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
              />
            </div>
          </div>

          {humanPreview && (
            <div className="rounded-lg border border-[#CFB09C] bg-[#F5ECE0] px-4 py-3 text-[13px] text-[#261B1A]">
              <strong>Resumo:</strong> {humanPreview}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="rounded-md border border-[#D8CECA] bg-[#FDF9F3] px-4 py-2 text-[13.5px] font-medium text-[#4A3E3A] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-5 py-2 text-[13.5px] font-medium transition cursor-pointer disabled:opacity-60"
            >
              {isSubmitting
                ? 'Salvando...'
                : editingId
                  ? 'Salvar alterações'
                  : 'Adicionar ao planejamento'}
            </button>
          </div>
        </form>
      )}

      {/* Month Selector + List */}
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-5">
        {/* Month Pills */}
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-wider text-[#8A7B73] mb-2">
            Selecione o mês para conferir ou dar baixa
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
            {commitmentsData.months.map((m) => {
              const isSelected = m.monthKey === activeMonth?.monthKey;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => onSelectMonthKey(m.monthKey)}
                  className={`shrink-0 rounded-lg border px-3.5 py-2 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-[#710002] bg-[#710002] text-[#FAF5EE]'
                      : 'border-[#D8CECA] bg-[#FDF9F3] hover:border-[#CFB09C] text-[#3A2D2B]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <span>{m.monthLabel}</span>
                    {m.pendingCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                          isSelected
                            ? 'bg-[#FAF5EE] text-[#710002]'
                            : 'bg-[#710002]/15 text-[#710002]'
                        }`}
                      >
                        {m.pendingCount}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] tabular-nums mt-0.5 ${
                      isSelected ? 'text-[#F1E3D2]' : 'text-[#7D6E67]'
                    }`}
                  >
                    {formatBRL(m.expensesTotal)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DDD4] pt-4">
          <h3 className="font-editorial text-[21px] font-medium text-[#261B1A]">
            Lançamentos de {activeMonth?.fullMonthLabel}
          </h3>

          <div className="flex flex-wrap gap-1.5 text-[12px]">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'pending', label: 'Falta pagar' },
                { id: 'paid', label: 'Já pagos' },
                { id: 'installment', label: 'Parcelados' },
                { id: 'recurring', label: 'Fixos' },
                { id: 'income', label: 'A receber' },
              ] as Array<{ id: FilterMode; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`rounded-full px-3 py-1 font-medium transition cursor-pointer ${
                  filterMode === f.id
                    ? 'bg-[#261B1A] text-[#FAF5EE]'
                    : 'border border-[#D8CECA] bg-[#FDF9F3] text-[#5C4E48] hover:bg-[#EFE4D6]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Occurrences List */}
        {filteredOccurrences.length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title={
              commitmentsData.items.length === 0
                ? 'Nenhum compromisso fora do cartão cadastrado ainda'
                : 'Nenhum item encontrado neste filtro/mês'
            }
            description={
              commitmentsData.items.length === 0
                ? 'Anote aqui aluguel, boletos, dinheiro emprestado para devolver a alguém ou compras parceladas no Pix. Tudo entra automaticamente na conta de quanto sobra livre no seu mês.'
                : 'Experimente trocar o filtro acima ou adicionar um novo lançamento para este mês.'
            }
            actionLabel="+ Adicionar compromisso"
            onAction={() => openNewForm()}
          />
        ) : (
          <div className="divide-y divide-[#EAE0D5]">
            {filteredOccurrences.map((occ) => {
              const catMeta =
                COMMITMENT_CATEGORY_META[occ.category] ??
                COMMITMENT_CATEGORY_META.outro;
              const isBusyRow = togglingKey === occ.occurrenceId;

              return (
                <div
                  key={occ.occurrenceId}
                  className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    occ.isPaid ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {/* Big tactile checkbox button */}
                    <button
                      type="button"
                      disabled={isBusyRow}
                      onClick={async () => {
                        setTogglingKey(occ.occurrenceId);
                        try {
                          await onTogglePaid(
                            occ.commitmentId,
                            occ.monthKey,
                            !occ.isPaid
                          );
                        } finally {
                          setTogglingKey(null);
                        }
                      }}
                      title={
                        occ.isPaid
                          ? 'Clique para voltar para Pendente'
                          : 'Clique para marcar como Pago / Recebido'
                      }
                      className={`mt-0.5 h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                        occ.isPaid
                          ? 'border-[#2E5238] bg-[#2E5238] text-[#FAF5EE]'
                          : 'border-[#BFAEA8] bg-[#FDFBF7] hover:border-[#710002]'
                      }`}
                    >
                      {occ.isPaid && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-semibold text-[14.5px] ${
                            occ.isPaid
                              ? 'line-through text-[#6D5F58]'
                              : 'text-[#261B1A]'
                          }`}
                        >
                          {occ.title}
                        </span>

                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${catMeta.badgeClass}`}
                        >
                          {catMeta.label}
                        </span>

                        {occ.kind === 'installment' && occ.installmentLabel && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#EFE4D6] px-2 py-0.5 text-[11px] font-medium text-[#5C473C] tabular-nums">
                            <Split className="h-3 w-3 text-[#710002]" />
                            Parcela {occ.installmentLabel}
                          </span>
                        )}

                        {occ.kind === 'recurring' && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#EFE4D6] px-2 py-0.5 text-[11px] font-medium text-[#5C473C]">
                            <Repeat className="h-3 w-3 text-[#710002]" />
                            Fixo mensal
                          </span>
                        )}
                      </div>

                      <div className="text-[12px] text-[#7D6E67] mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <span>
                          {occ.isPaid
                            ? occ.direction === 'income'
                              ? '✅ Já recebido neste mês'
                              : '✅ Já pago neste mês'
                            : occ.dueDay
                              ? `Vence dia ${String(occ.dueDay).padStart(2, '0')}`
                              : 'Pendente neste mês'}
                        </span>
                        {occ.counterparty && <span>• {occ.counterparty}</span>}
                        {occ.totalCommitmentAmount && (
                          <span>
                            • Compra total: {formatBRL(occ.totalCommitmentAmount)}
                          </span>
                        )}
                        {occ.notes && <span>• {occ.notes}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-9 sm:pl-0 shrink-0">
                    <span
                      className={`text-[16px] font-bold tabular-nums ${
                        occ.direction === 'income'
                          ? 'text-[#2E5238]'
                          : occ.isPaid
                            ? 'text-[#6D5F58]'
                            : 'text-[#710002]'
                      }`}
                    >
                      {occ.direction === 'income' ? '+' : ''}
                      {formatBRL(occ.amount)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(occ.commitmentId)}
                        title="Editar compromisso"
                        className="rounded p-1.5 text-[#6D5F58] hover:text-[#261B1A] hover:bg-[#EFE4D6] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            id: occ.commitmentId,
                            title: occ.title,
                          })
                        }
                        title="Excluir compromisso"
                        className="rounded p-1.5 text-[#6D5F58] hover:text-[#710002] hover:bg-[#EFE4D6] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir compromisso?"
        description={`Tem certeza que deseja remover "${deleteTarget?.title ?? ''}" do seu planejamento? Todas as parcelas futuras vinculadas a ele deixarão de ser contadas.`}
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
