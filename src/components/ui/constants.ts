import type {
  BankKey,
  CommitmentCategory,
  VaultInstitutionKey,
} from '@/types/finance';

export const BANK_ORDER: Record<BankKey, number> = {
  bradesco: 1,
  mercadopago: 2,
  nubank: 3,
};

export const CARD_BAR_COLORS: Record<BankKey, string> = {
  bradesco: '#710002',
  mercadopago: '#A4968F',
  nubank: '#CFB09C',
};

export const BANK_BADGE_COLORS: Record<VaultInstitutionKey, string> = {
  bradesco: 'bg-[#710002]/10 text-[#710002] border-[#710002]/25',
  nubank: 'bg-[#CFB09C]/30 text-[#5C4332] border-[#CFB09C]',
  mercadopago: 'bg-[#A4968F]/20 text-[#4F443F] border-[#A4968F]/50',
  outro: 'bg-[#EFE4D6] text-[#5C473C] border-[#D8CECA]',
};

export const BANK_DISPLAY_LABELS: Record<VaultInstitutionKey, string> = {
  bradesco: 'Bradesco',
  nubank: 'Nubank',
  mercadopago: 'Mercado Pago',
  outro: 'Outro',
};

export const COMMITMENT_CATEGORY_META: Record<
  CommitmentCategory,
  { label: string; badgeClass: string }
> = {
  emprestimo: {
    label: 'Empréstimo / Amigo',
    badgeClass: 'bg-[#710002]/10 text-[#710002] border-[#710002]/25',
  },
  moradia: {
    label: 'Casa & Moradia',
    badgeClass: 'bg-[#CFB09C]/30 text-[#5C4332] border-[#CFB09C]',
  },
  assinatura: {
    label: 'Fixo / Assinatura',
    badgeClass: 'bg-[#EFE4D6] text-[#5C473C] border-[#D8CECA]',
  },
  boleto: {
    label: 'Boleto / Conta',
    badgeClass: 'bg-[#A4968F]/20 text-[#4F443F] border-[#A4968F]/45',
  },
  saude: {
    label: 'Saúde',
    badgeClass: 'bg-[#E5ECE6] text-[#2E5238] border-[#BFD1C2]',
  },
  transporte: {
    label: 'Transporte',
    badgeClass: 'bg-[#EFE4D6] text-[#5C473C] border-[#D8CECA]',
  },
  educacao: {
    label: 'Estudos',
    badgeClass: 'bg-[#E8E2EC] text-[#4A3B54] border-[#CFC4D8]',
  },
  lazer: {
    label: 'Lazer & Viagem',
    badgeClass: 'bg-[#F5E6D3] text-[#6E4720] border-[#DFC5A5]',
  },
  pessoal: {
    label: 'Pessoal',
    badgeClass: 'bg-[#EFE4D6] text-[#4A3E3A] border-[#D8CECA]',
  },
  renda_extra: {
    label: 'A Receber / Extra',
    badgeClass: 'bg-[#E3EFE6] text-[#1F5733] border-[#B6D4BE]',
  },
  outro: {
    label: 'Outro',
    badgeClass: 'bg-[#EFE4D6] text-[#5C473C] border-[#D8CECA]',
  },
};
