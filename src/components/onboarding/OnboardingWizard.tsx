'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  ExternalLink,
  KeyRound,
  Sparkles,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CommitmentKind,
  PluggyCredentialsStatus,
} from '@/types/finance';

interface OnboardingWizardProps {
  open: boolean;
  initialName: string;
  initialIncome: number;
  pluggyConfigured: boolean;
  onSaveProfile: (params: {
    userName: string;
    monthlyIncome: number;
    onboardingCompleted: boolean;
  }) => Promise<void>;
  onSavePluggy: (payload: {
    clientId: string;
    clientSecret: string;
    itemBradesco?: string;
    itemMercadoPago?: string;
    itemNubank?: string;
  }) => Promise<PluggyCredentialsStatus>;
  onCreateFirstCommitment: (payload: {
    title: string;
    amount: number;
    kind: CommitmentKind;
    startMonth: string;
    totalInstallments?: number | null;
  }) => Promise<void>;
  onClose: () => void;
}

export function OnboardingWizard({
  open,
  initialName,
  initialIncome,
  pluggyConfigured,
  onSaveProfile,
  onSavePluggy,
  onCreateFirstCommitment,
  onClose,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(initialName === 'Usuário' ? '' : initialName);
  const [income, setIncome] = useState<string>(
    initialIncome > 0 ? String(initialIncome) : ''
  );

  const [bankChoice, setBankChoice] = useState<'manual' | 'pluggy'>(
    pluggyConfigured ? 'pluggy' : 'manual'
  );
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [itemBradesco, setItemBradesco] = useState('');
  const [itemMercadoPago, setItemMercadoPago] = useState('');
  const [itemNubank, setItemNubank] = useState('');

  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [firstTitle, setFirstTitle] = useState('');
  const [firstAmount, setFirstAmount] = useState('');
  const [firstKind, setFirstKind] = useState<CommitmentKind>('recurring');
  const [firstInstallments, setFirstInstallments] = useState('3');

  const [isBusy, setIsBusy] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSkipAll() {
    setIsBusy(true);
    try {
      await onSaveProfile({
        userName: name.trim() || initialName || 'Usuário',
        monthlyIncome: Math.max(0, Number(income) || initialIncome || 0),
        onboardingCompleted: true,
      });
      onClose();
    } catch {
      onClose();
    } finally {
      setIsBusy(false);
    }
  }

  async function handleStep1Next(e: React.FormEvent) {
    e.preventDefault();
    setStepError(null);
    const cleanedName = name.trim() || initialName || 'Usuário';
    const numIncome = Math.max(0, Number(income) || 0);

    setIsBusy(true);
    try {
      await onSaveProfile({
        userName: cleanedName,
        monthlyIncome: numIncome,
        onboardingCompleted: false,
      });
      setStep(2);
    } catch (err) {
      setStepError(
        err instanceof Error ? err.message : 'Não foi possível salvar seu perfil.'
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function handleStep2Next(e: React.FormEvent) {
    e.preventDefault();
    setStepError(null);

    if (bankChoice === 'manual' || pluggyConfigured) {
      setStep(3);
      return;
    }

    if (!clientId.trim() || !clientSecret.trim()) {
      setStepError(
        'Cole o Client ID e o Client Secret da Pluggy, ou escolha "Começar sem conectar bancos agora".'
      );
      return;
    }

    setIsBusy(true);
    try {
      await onSavePluggy({
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
        itemBradesco: itemBradesco.trim() || undefined,
        itemMercadoPago: itemMercadoPago.trim() || undefined,
        itemNubank: itemNubank.trim() || undefined,
      });
      setStep(3);
    } catch (err) {
      setStepError(
        err instanceof Error ? err.message : 'Erro ao conectar chaves da Pluggy.'
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function handleStep3Finish(e: React.FormEvent) {
    e.preventDefault();
    setStepError(null);
    setIsBusy(true);
    try {
      const amountNum = Number(firstAmount);
      if (firstTitle.trim() && Number.isFinite(amountNum) && amountNum > 0) {
        await onCreateFirstCommitment({
          title: firstTitle.trim(),
          amount: amountNum,
          kind: firstKind,
          startMonth: defaultMonth,
          totalInstallments:
            firstKind === 'installment'
              ? Math.max(2, Number(firstInstallments) || 2)
              : null,
        });
      }

      await onSaveProfile({
        userName: name.trim() || initialName || 'Usuário',
        monthlyIncome: Math.max(0, Number(income) || initialIncome || 0),
        onboardingCompleted: true,
      });
      onClose();
    } catch (err) {
      setStepError(
        err instanceof Error ? err.message : 'Erro ao concluir configuração.'
      );
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#261B1A]/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-[14px] border border-[#CFB09C] bg-[#FAF5EE] p-6 sm:p-8 shadow-2xl text-[#261B1A] my-8">
        {/* Progress Header */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E6DDD4]">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#710002]/10 px-3 py-1 text-[12px] font-semibold text-[#710002]">
              <Sparkles className="h-3.5 w-3.5" />
              Passo {step} de 3
            </span>
            <span className="text-[12.5px] text-[#6D5F58] hidden sm:inline">
              Configuração rápida (menos de 1 minuto)
            </span>
          </div>

          <button
            type="button"
            onClick={handleSkipAll}
            disabled={isBusy}
            className="inline-flex items-center gap-1 text-[12.5px] text-[#6D5F58] hover:text-[#261B1A] cursor-pointer"
          >
            <span>Pular e explorar</span>
            <X className="h-4 w-4" />
          </button>
        </div>

        {stepError && (
          <div className="mt-4 rounded-lg border border-[#710002]/30 bg-[#710002]/5 px-3.5 py-2.5 text-[13px] text-[#710002]">
            {stepError}
          </div>
        )}

        {/* STEP 1: Nome e Renda */}
        {step === 1 && (
          <form onSubmit={handleStep1Next} className="mt-5 space-y-5">
            <div>
              <h2 className="font-editorial text-[26px] font-medium leading-snug">
                Bem-vindo ao seu painel Finanças!
              </h2>
              <p className="text-[14px] text-[#5C4E48] mt-1">
                Todos os seus dados ficam isolados na sua conta pessoal. Vamos começar com o básico para montar o Raio-X do seu mês:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px]">
              <div>
                <label className="flex items-center gap-1.5 font-medium text-[#3A2D2B] mb-1.5">
                  <User className="h-4 w-4 text-[#710002]" />
                  <span>Como prefere ser chamado?</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex.: Lucas, Ana..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#710002]"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 font-medium text-[#3A2D2B] mb-1.5">
                  <Wallet className="h-4 w-4 text-[#710002]" />
                  <span>Sua renda mensal líquida (R$)</span>
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  placeholder="Ex.: 3500"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3.5 py-2.5 text-[14px] tabular-nums focus:outline-none focus:border-[#710002]"
                />
                <span className="block text-[11.5px] text-[#7D6E67] mt-1">
                  Usado apenas para calcular quanto sobra livre no fim do mês.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-5 py-2.5 text-[14px] font-medium transition cursor-pointer disabled:opacity-60"
              >
                <span>{isBusy ? 'Salvando...' : 'Continuar'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        {/* STEP 2: Conectar bancos ou usar modo manual */}
        {step === 2 && (
          <form onSubmit={handleStep2Next} className="mt-5 space-y-5">
            <div>
              <h2 className="font-editorial text-[25px] font-medium leading-snug">
                Como você quer usar o aplicativo?
              </h2>
              <p className="text-[13.5px] text-[#5C4E48] mt-1">
                Você pode usar o app de forma manual agora mesmo ou puxar suas faturas e saldos automaticamente via Open Finance gratuito.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setBankChoice('manual')}
                className={`text-left rounded-xl border p-4 transition cursor-pointer ${
                  bankChoice === 'manual'
                    ? 'border-[#710002] bg-[#F5EBE0] ring-1 ring-[#710002]/30'
                    : 'border-[#D8CECA] bg-[#FDF9F3] hover:border-[#CFB09C]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-[14.5px] text-[#261B1A]">
                    Começar agora (sem bancos)
                  </span>
                  {bankChoice === 'manual' && (
                    <Check className="h-4 w-4 text-[#710002]" />
                  )}
                </div>
                <p className="text-[12.5px] text-[#5C4E48] leading-relaxed">
                  Entre direto para planejar suas <strong>Contas & Compromissos</strong>, simular <strong>Cofrinhos</strong> e comparar onde comprar <strong>Dólar</strong>. Você pode conectar seus bancos depois em Configurações.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setBankChoice('pluggy')}
                className={`text-left rounded-xl border p-4 transition cursor-pointer ${
                  bankChoice === 'pluggy'
                    ? 'border-[#710002] bg-[#F5EBE0] ring-1 ring-[#710002]/30'
                    : 'border-[#D8CECA] bg-[#FDF9F3] hover:border-[#CFB09C]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-[14.5px] text-[#261B1A]">
                    Conectar bancos (Open Finance)
                  </span>
                  {bankChoice === 'pluggy' && (
                    <Check className="h-4 w-4 text-[#710002]" />
                  )}
                </div>
                <p className="text-[12.5px] text-[#5C4E48] leading-relaxed">
                  Puxa automaticamente saldos, limites e parcelas futuras do <strong>Nubank, Bradesco e Mercado Pago</strong> usando sua conta gratuita no Meu Pluggy.
                </p>
              </button>
            </div>

            {bankChoice === 'pluggy' && !pluggyConfigured && (
              <div className="rounded-xl border border-[#E2D5C7] bg-[#FDF9F3] p-4 space-y-3.5 text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#710002] flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4" />
                    Passo a passo rápido (grátis):
                  </span>
                  <a
                    href="https://passport.pluggy.ai/connections"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-semibold underline text-[#710002]"
                  >
                    Abrir meu.pluggy.ai <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <ol className="list-decimal list-inside space-y-1 text-[12.5px] text-[#4A3E3A]">
                  <li>Crie sua conta gratuita com seu CPF em <strong>meu.pluggy.ai</strong> e conecte seus bancos.</li>
                  <li>Vá na aba <strong>Acesso via API</strong>, marque os bancos e clique em <strong>Criar acesso</strong>.</li>
                  <li>Cole abaixo o <code>Client ID</code>, o <code>Client Secret</code> e o código de cada banco conectado:</li>
                </ol>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="Client ID (código UUID)"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12px]"
                  />
                  <input
                    type="password"
                    autoComplete="new-password"
                    placeholder="Client Secret"
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12px]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="Código Bradesco (opcional)"
                    value={itemBradesco}
                    onChange={(e) => setItemBradesco(e.target.value)}
                    className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12px]"
                  />
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="Código Mercado Pago (opcional)"
                    value={itemMercadoPago}
                    onChange={(e) => setItemMercadoPago(e.target.value)}
                    className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12px]"
                  />
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="Código Nubank (opcional)"
                    value={itemNubank}
                    onChange={(e) => setItemNubank(e.target.value)}
                    className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12px]"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-[13px] text-[#6D5F58] hover:text-[#261B1A] cursor-pointer"
              >
                ← Voltar
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-5 py-2.5 text-[14px] font-medium transition cursor-pointer disabled:opacity-60"
              >
                <span>
                  {isBusy
                    ? 'Conectando...'
                    : bankChoice === 'pluggy' && !pluggyConfigured
                      ? 'Conectar e avançar'
                      : 'Continuar'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Primeiro compromisso opcional */}
        {step === 3 && (
          <form onSubmit={handleStep3Finish} className="mt-5 space-y-5">
            <div>
              <h2 className="font-editorial text-[25px] font-medium leading-snug">
                Quer anotar uma conta fixa ou compromisso do mês?
              </h2>
              <p className="text-[13.5px] text-[#5C4E48] mt-1">
                Opcional: adicione algo que não passa no cartão (ex.: aluguel, academia, internet ou devolver um valor para um amigo).
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[12px]">
              {[
                { label: 'Aluguel / Condomínio', kind: 'recurring' as const },
                { label: 'Academia / Internet', kind: 'recurring' as const },
                { label: 'Devolver dinheiro emprestado', kind: 'once' as const },
                { label: 'Compra parcelada no Pix', kind: 'installment' as const },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setFirstTitle(preset.label);
                    setFirstKind(preset.kind);
                  }}
                  className="rounded-full border border-[#CFB09C] bg-[#EFE4D6]/70 hover:bg-[#E5D4C0] px-3 py-1 font-medium text-[#5C473C] cursor-pointer"
                >
                  + {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 text-[13.5px]">
              <div className="sm:col-span-6">
                <label className="block font-medium text-[#3A2D2B] mb-1">
                  Descrição
                </label>
                <input
                  type="text"
                  placeholder="Ex.: Devolver empréstimo pro João"
                  value={firstTitle}
                  onChange={(e) => setFirstTitle(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block font-medium text-[#3A2D2B] mb-1">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex.: 120"
                  value={firstAmount}
                  onChange={(e) => setFirstAmount(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block font-medium text-[#3A2D2B] mb-1">
                  Frequência
                </label>
                <select
                  value={firstKind}
                  onChange={(e) => setFirstKind(e.target.value as CommitmentKind)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-2.5 py-2"
                >
                  <option value="recurring">Fixo todo mês</option>
                  <option value="once">Só neste mês</option>
                  <option value="installment">Parcelado</option>
                </select>
              </div>

              {firstKind === 'installment' && (
                <div className="sm:col-span-4">
                  <label className="block font-medium text-[#3A2D2B] mb-1">
                    Quantas parcelas?
                  </label>
                  <input
                    type="number"
                    min="2"
                    max="60"
                    value={firstInstallments}
                    onChange={(e) => setFirstInstallments(e.target.value)}
                    className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="text-[13px] text-[#6D5F58] hover:text-[#261B1A] cursor-pointer"
              >
                ← Voltar
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-5 py-2.5 text-[14px] font-medium transition cursor-pointer disabled:opacity-60"
              >
                <CalendarCheck2 className="h-4 w-4" />
                <span>
                  {isBusy
                    ? 'Finalizando...'
                    : firstTitle.trim() && Number(firstAmount) > 0
                      ? 'Salvar e abrir painel'
                      : 'Ir direto para o painel'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
