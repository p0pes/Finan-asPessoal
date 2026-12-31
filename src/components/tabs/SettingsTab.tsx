'use client';

import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  HelpCircle,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { InfoTooltip } from '@/components/InfoTooltip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type {
  DashboardPayload,
  PluggyCredentialsStatus,
} from '@/types/finance';

interface SettingsTabProps {
  data: DashboardPayload;
  pluggyStatus: PluggyCredentialsStatus;
  userName: string;
  monthlyIncome: number;
  isSavingConfig: boolean;
  isSyncing: boolean;
  onChangeUserName: (val: string) => void;
  onChangeMonthlyIncome: (val: number) => void;
  onPersistProfile: () => Promise<void>;
  onRefreshBanks: () => Promise<void>;
  onSavePluggy: (payload: Record<string, string | null | undefined>) => Promise<void>;
  onClearPluggyBank: (
    field: 'itemBradesco' | 'itemMercadoPago' | 'itemNubank'
  ) => Promise<void>;
  onOpenOnboardingWizard: () => void;
}

export function SettingsTab({
  data,
  pluggyStatus,
  userName,
  monthlyIncome,
  isSavingConfig,
  isSyncing,
  onChangeUserName,
  onChangeMonthlyIncome,
  onPersistProfile,
  onRefreshBanks,
  onSavePluggy,
  onClearPluggyBank,
  onOpenOnboardingWizard,
}: SettingsTabProps) {
  const [pluggyClientId, setPluggyClientId] = useState('');
  const [pluggyClientSecret, setPluggyClientSecret] = useState('');
  const [pluggyItemBradesco, setPluggyItemBradesco] = useState('');
  const [pluggyItemMercadoPago, setPluggyItemMercadoPago] = useState('');
  const [pluggyItemNubank, setPluggyItemNubank] = useState('');
  const [isSavingPluggy, setIsSavingPluggy] = useState(false);
  const [pluggyToast, setPluggyToast] = useState<string | null>(null);
  const [pluggyFormError, setPluggyFormError] = useState<string | null>(null);
  const [showStepByStepGuide, setShowStepByStepGuide] = useState(
    !pluggyStatus.configured
  );
  const [confirmRemoveField, setConfirmRemoveField] = useState<{
    field: 'itemBradesco' | 'itemMercadoPago' | 'itemNubank';
    label: string;
  } | null>(null);

  async function handlePluggySubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingPluggy(true);
    setPluggyFormError(null);
    setPluggyToast(null);

    try {
      const payload: Record<string, string | null | undefined> = {};
      if (pluggyClientId.trim()) payload.clientId = pluggyClientId.trim();
      if (pluggyClientSecret.trim()) {
        payload.clientSecret = pluggyClientSecret.trim();
      }
      if (pluggyItemBradesco.trim()) {
        payload.itemBradesco = pluggyItemBradesco.trim();
      }
      if (pluggyItemMercadoPago.trim()) {
        payload.itemMercadoPago = pluggyItemMercadoPago.trim();
      }
      if (pluggyItemNubank.trim()) {
        payload.itemNubank = pluggyItemNubank.trim();
      }

      await onSavePluggy(payload);
      setPluggyClientId('');
      setPluggyClientSecret('');
      setPluggyItemBradesco('');
      setPluggyItemMercadoPago('');
      setPluggyItemNubank('');
      setPluggyToast('Chaves salvas com criptografia e bancos sincronizados!');
      setTimeout(() => setPluggyToast(null), 4500);
    } catch (err) {
      setPluggyFormError(
        err instanceof Error ? err.message : 'Erro ao salvar credenciais.'
      );
    } finally {
      setIsSavingPluggy(false);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bancos Conectados */}
        <div className="lg:col-span-7 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 flex flex-col justify-between">
          <div>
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
              {pluggyStatus.configured && (
                <button
                  type="button"
                  onClick={onRefreshBanks}
                  disabled={isSyncing}
                  className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-3.5 py-1.5 text-[12.5px] font-medium cursor-pointer disabled:opacity-60"
                >
                  {isSyncing ? 'Atualizando...' : 'Atualizar dados agora'}
                </button>
              )}
            </div>

            <div className="divide-y divide-[#EAE0D5] text-[13.5px]">
              {data.connections.length === 0 ? (
                <div className="py-5 text-[13px] text-[#7D6E67] leading-relaxed">
                  Nenhum banco automático conectado no momento. Isso é{' '}
                  <strong>totalmente opcional</strong> — se quiser puxar suas faturas e saldos sozinho, siga o passo a passo logo abaixo.
                </div>
              ) : (
                data.connections.map((c) => (
                  <div
                    key={c.bank}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-[#261B1A]">
                        {c.bankLabel}
                      </div>
                      <div className="text-[12px] text-[#7D6E67] tabular-nums">
                        Última leitura do banco:{' '}
                        {c.lastUpdatedAt
                          ? new Date(c.lastUpdatedAt).toLocaleString('pt-BR')
                          : '—'}
                      </div>
                    </div>
                    <span className="rounded-full border border-[#CFB09C] bg-[#EADACA] px-2.5 py-0.5 text-[11.5px] font-medium text-[#5C473C]">
                      Conectado
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E6DDD4] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6D5F58]">
            <span>Quer atualizar o saldo no banco antes do ciclo diário?</span>
            <a
              href="https://passport.pluggy.ai/connections"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#710002] underline"
            >
              Abrir carteira no Meu Pluggy <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Perfil & Renda */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onPersistProfile();
          }}
          className="lg:col-span-5 rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-[20px] font-medium">
                Seu Perfil & Renda
              </h3>
              <button
                type="button"
                onClick={onOpenOnboardingWizard}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#710002] hover:underline cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                Assistente inicial
              </button>
            </div>

            <div className="space-y-3.5 text-[13.5px]">
              <div>
                <label className="block text-[#4A3E3A] font-medium mb-1">
                  Seu nome (aparece no menu lateral)
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => onChangeUserName(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-[#4A3E3A] font-medium mb-1">
                  <span>Renda mensal líquida (R$)</span>
                  <InfoTooltip text="Quanto você recebe líquido no mês. Usado apenas para calcular quanto sobra livre depois de pagar faturas, compromissos e cofrinhos." />
                </label>
                <input
                  type="number"
                  step="50"
                  value={monthlyIncome}
                  onChange={(e) => onChangeMonthlyIncome(Number(e.target.value))}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 tabular-nums"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSavingConfig}
            className="w-full rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-4 py-2.5 text-[13.5px] font-medium cursor-pointer disabled:opacity-60"
          >
            {isSavingConfig ? 'Salvando...' : 'Salvar Perfil'}
          </button>
        </form>
      </div>

      {/* Credenciais da Pluggy por usuário (didático e sem jargões técnicos) */}
      <form
        onSubmit={handlePluggySubmit}
        autoComplete="off"
        className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#710002]" />
              <h3 className="font-editorial text-[20px] font-medium">
                Conexão Automática com Seus Bancos (Meu Pluggy)
              </h3>
            </div>
            <p className="text-[12.5px] text-[#6D5F58] mt-0.5">
              Suas chaves ficam protegidas por criptografia (AES-256) exclusivamente na sua conta. Deixe em branco os campos que não quiser alterar.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFB09C] bg-[#EFE4D6] px-3 py-1 text-[11.5px] font-medium text-[#5C473C]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#710002]" />
            {pluggyStatus.configured ? 'Ativo & Criptografado' : 'Opcional / Pendente'}
          </span>
        </div>

        {/* Didactic Expandable Visual Guide */}
        <div className="rounded-lg border border-[#E2D5C7] bg-[#F5ECE0]/80 px-4 py-3">
          <button
            type="button"
            onClick={() => setShowStepByStepGuide((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left text-[13px] font-medium text-[#710002] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle className="h-4 w-4" />
              <span>Onde encontro esses códigos? Veja o passo a passo simples (grátis)</span>
            </span>
            {showStepByStepGuide ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showStepByStepGuide && (
            <div className="mt-3 pt-3 border-t border-[#E6DDD4] grid grid-cols-1 md:grid-cols-3 gap-3 text-[12.5px] text-[#4A3E3A]">
              <div className="rounded-lg bg-[#FAF5EE] border border-[#E6DDD4] p-3">
                <strong className="text-[#710002] block mb-1">
                  1. Conecte seus bancos
                </strong>
                Entre em{' '}
                <a
                  href="https://passport.pluggy.ai/connections"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline text-[#710002]"
                >
                  passport.pluggy.ai
                </a>{' '}
                com seu CPF (é gratuito para até 5 bancos) e autorize Nubank, Bradesco ou Mercado Pago no aplicativo do banco.
              </div>
              <div className="rounded-lg bg-[#FAF5EE] border border-[#E6DDD4] p-3">
                <strong className="text-[#710002] block mb-1">
                  2. Gere suas chaves de leitura
                </strong>
                No site do Meu Pluggy, clique na aba <strong>Acesso via API</strong>, marque os bancos que conectou e toque em <strong>Criar acesso</strong>.
              </div>
              <div className="rounded-lg bg-[#FAF5EE] border border-[#E6DDD4] p-3">
                <strong className="text-[#710002] block mb-1">
                  3. Copie e cole abaixo
                </strong>
                Copie o <strong>Client ID</strong>, o <strong>Client Secret</strong> e o <strong>Código de cada banco</strong> (Item ID, formato <code>xxxx-xxxx-...</code>) nos campos abaixo e salve.
              </div>
            </div>
          )}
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
              Chave de Identificação (Client ID)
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
                  ? 'Deixe em branco para manter o atual'
                  : 'Ex.: 12345678-1234-1234-1234-123456789abc'
              }
              value={pluggyClientId}
              onChange={(e) => setPluggyClientId(e.target.value)}
              className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
            />
          </div>

          <div>
            <label className="block text-[#4A3E3A] font-medium mb-1">
              Senha de Leitura (Client Secret)
              {pluggyStatus.hasClientSecret && (
                <span className="ml-2 text-[11.5px] font-normal text-[#7D6E67]">
                  (já salva com criptografia)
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
                  : 'Cole seu Client Secret aqui'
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
                Código do Banco — Bradesco
              </label>
              {pluggyStatus.banks.bradesco && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmRemoveField({
                      field: 'itemBradesco',
                      label: 'Bradesco',
                    })
                  }
                  className="text-[11.5px] text-[#710002] hover:underline cursor-pointer"
                >
                  Desconectar
                </button>
              )}
            </div>
            <input
              type="text"
              autoComplete="off"
              placeholder={
                pluggyStatus.banks.bradesco
                  ? `Atual: ${pluggyStatus.banks.bradesco}`
                  : 'Opcional — Item ID do Bradesco'
              }
              value={pluggyItemBradesco}
              onChange={(e) => setPluggyItemBradesco(e.target.value)}
              className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[#4A3E3A] font-medium">
                Código do Banco — Mercado Pago
              </label>
              {pluggyStatus.banks.mercadopago && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmRemoveField({
                      field: 'itemMercadoPago',
                      label: 'Mercado Pago',
                    })
                  }
                  className="text-[11.5px] text-[#710002] hover:underline cursor-pointer"
                >
                  Desconectar
                </button>
              )}
            </div>
            <input
              type="text"
              autoComplete="off"
              placeholder={
                pluggyStatus.banks.mercadopago
                  ? `Atual: ${pluggyStatus.banks.mercadopago}`
                  : 'Opcional — Item ID do Mercado Pago'
              }
              value={pluggyItemMercadoPago}
              onChange={(e) => setPluggyItemMercadoPago(e.target.value)}
              className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] px-3 py-2 font-mono text-[12.5px]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[#4A3E3A] font-medium">
                Código do Banco — Nubank
              </label>
              {pluggyStatus.banks.nubank && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmRemoveField({
                      field: 'itemNubank',
                      label: 'Nubank',
                    })
                  }
                  className="text-[11.5px] text-[#710002] hover:underline cursor-pointer"
                >
                  Desconectar
                </button>
              )}
            </div>
            <input
              type="text"
              autoComplete="off"
              placeholder={
                pluggyStatus.banks.nubank
                  ? `Atual: ${pluggyStatus.banks.nubank}`
                  : 'Opcional — Item ID do Nubank'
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

      {/* Compartilhar com Amigos & Família */}
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6">
        <h3 className="font-editorial text-[20px] font-medium mb-2">
          Quer convidar amigos ou família para usar?
        </h3>
        <p className="text-[13.5px] text-[#5C4E48] mb-4">
          Basta enviar o link do site! Cada pessoa cria a própria conta com e-mail e senha, e o banco de dados mantém tudo 100% separado e privado:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[13px]">
          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              1. Criar conta em 10 segundos
            </div>
            <p className="text-[#5C4E48]">
              Na tela de acesso, clicar em <strong>Criar conta</strong> e seguir o assistente inicial de 3 passos.
            </p>
          </div>
          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              2. Usar na hora (mesmo sem banco)
            </div>
            <p className="text-[#5C4E48]">
              Contas & Compromissos, Cofrinhos e Comparador de Dólar já funcionam imediatamente sem precisar configurar nada externo.
            </p>
          </div>
          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              3. Open Finance opcional
            </div>
            <p className="text-[#5C4E48]">
              Quem quiser puxar faturas e saldos automáticos cria uma conta grátis com o próprio CPF em <code>meu.pluggy.ai</code> e cola os códigos acima.
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmRemoveField)}
        title={`Desconectar ${confirmRemoveField?.label ?? 'banco'}?`}
        description="Isso remove apenas o vínculo deste banco no painel. Você poderá reconectá-lo quando quiser."
        confirmLabel="Sim, desconectar"
        onConfirm={async () => {
          if (!confirmRemoveField) return;
          await onClearPluggyBank(confirmRemoveField.field);
          setConfirmRemoveField(null);
        }}
        onCancel={() => setConfirmRemoveField(null)}
      />
    </div>
  );
}
