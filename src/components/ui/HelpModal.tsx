'use client';

import React from 'react';
import { X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#261B1A]/45 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-[12px] border border-[#CFB09C] bg-[#FAF5EE] p-6 sm:p-7 shadow-xl text-[#261B1A] my-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6DDD4] pb-3.5">
          <div>
            <h2 className="font-editorial text-[24px] font-medium">
              Como usar o seu painel Finanças
            </h2>
            <p className="text-[13px] text-[#6D5F58]">
              Guia rápido e sem termos complicados — pensado para você usar sem precisar perguntar nada
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#6D5F58] hover:bg-[#EFE4D6] hover:text-[#261B1A] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px] leading-relaxed">
          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              🧭 Raio-X do Seu Mês (Visão Geral)
            </div>
            <p className="text-[#5C4E48]">
              Mostra de forma direta quanto entra no mês (salário + extras), quanto já está comprometido (cartões + contas avulsas + cofrinhos) e <strong>quanto sobra livre de verdade</strong>.
            </p>
          </div>

          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              🗓️ Contas & Compromissos (Fora do Cartão)
            </div>
            <p className="text-[#5C4E48]">
              Anote boletos, aluguel, academia, dinheiro emprestado para devolver a um amigo ou compras parceladas no Pix. Marque como <strong>Pago</strong> com um clique para atualizar o mês.
            </p>
          </div>

          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              📊 Faturas Futuras & Cartões
            </div>
            <p className="text-[#5C4E48]">
              Junta automaticamente suas faturas e parcelas futuras dos bancos conectados. <strong>Barras cheias</strong> são faturas próximas; <strong>listradas</strong> são projeções dos meses seguintes.
            </p>
          </div>

          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              💵 Câmbio & Dólar (Comparador Real)
            </div>
            <p className="text-[#5C4E48]">
              Acompanhe o gráfico do dólar, defina sua meta de preço e veja <strong>onde sai mais barato comprar hoje</strong> (Wise, Nomad, Inter, Nubank, XP, Avenue...) já somando taxas e IOF.
            </p>
          </div>

          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              🐷 Cofrinhos & Metas
            </div>
            <p className="text-[#5C4E48]">
              Crie objetivos (viagem, reserva de emergência) e simule quanto guardar por mês — o app calcula sozinho os juros do CDI oficial do Banco Central.
            </p>
          </div>

          <div className="rounded-lg border border-[#E6DDD4] bg-[#FDF9F3] p-4">
            <div className="font-semibold text-[#710002] mb-1">
              🔄 Preciso conectar meus bancos?
            </div>
            <p className="text-[#5C4E48]">
              <strong>É opcional!</strong> Você já pode usar Compromissos, Cofrinhos e Dólar sem conectar banco nenhum. Se conectar gratuitamente pelo <code>meu.pluggy.ai</code>, seus saldos e faturas vêm sozinhos 1x/dia.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-5 py-2 text-[13.5px] font-medium cursor-pointer"
          >
            Entendi, vamos lá!
          </button>
        </div>
      </div>
    </div>
  );
}
