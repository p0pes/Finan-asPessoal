import type {
  DollarPlatformConfig,
  DollarPurpose,
} from '@/types/finance';

/**
 * Alíquotas padrão de IOF vigentes no Brasil (Decreto nº 12.499/2025):
 * - Viagem / Conta Global / Cartão Internacional / Espécie: 3,50%
 * - Remessa para Investimentos no Exterior: 1,10%
 */
export const DEFAULT_IOF_TRAVEL_PCT = 3.5;
export const DEFAULT_IOF_INVEST_PCT = 1.1;

export const DOLLAR_PLATFORMS: DollarPlatformConfig[] = [
  {
    id: 'nubank_global',
    name: 'Nubank Conta Global',
    badge: 'Nu Ultravioleta / Wise',
    category: 'global_account',
    defaultSpreadPct: 0.9,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: false,
    highlightNote: 'Infraestrutura Wise integrada ao app Nubank (clientes Ultravioleta).',
  },
  {
    id: 'inter_global',
    name: 'Inter Global',
    badge: 'Banco Digital',
    category: 'global_account',
    defaultSpreadPct: 0.99,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: true,
    tiers: [
      { id: 'padrao', label: 'Padrão (0,99%)', spreadPct: 0.99 },
      { id: 'one', label: 'Inter One (0,85%)', spreadPct: 0.85 },
      { id: 'black', label: 'Black / Win (0,75%)', spreadPct: 0.75 },
    ],
    highlightNote: 'Conta em dólar + investimentos EUA no mesmo app do Banco Inter.',
  },
  {
    id: 'revolut',
    name: 'Revolut',
    badge: 'Multimoeda',
    category: 'global_account',
    defaultSpreadPct: 1.0,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: true,
    highlightNote: 'Ótima para viagens em múltiplos países e câmbio em dias úteis.',
    weekendWarning: 'Atenção: cobra +1% extra em conversões feitas no fim de semana.',
  },
  {
    id: 'wise',
    name: 'Wise',
    badge: '40+ Moedas',
    category: 'global_account',
    defaultSpreadPct: 1.1,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: false,
    highlightNote: 'Referência mundial em transparência e viagens para EUA, Europa e Ásia.',
  },
  {
    id: 'xp_global',
    name: 'XP Conta Internacional',
    badge: 'Corretora & Cartão',
    category: 'broker',
    defaultSpreadPct: 1.5,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: true,
    tiers: [
      { id: 'padrao', label: 'Padrão (1,50%)', spreadPct: 1.5 },
      { id: 'investidor', label: 'Alta Renda / Promo (1,15%)', spreadPct: 1.15 },
    ],
    highlightNote: 'Unifica investimentos no exterior e cartão de débito internacional XP.',
  },
  {
    id: 'avenue',
    name: 'Avenue',
    badge: 'EUA & Investimentos',
    category: 'broker',
    defaultSpreadPct: 1.5,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: true,
    tiers: [
      { id: 'invest', label: 'Câmbio Padrão (1,50%)', spreadPct: 1.5 },
      { id: 'promo', label: 'Volume / Private (1,20%)', spreadPct: 1.2 },
    ],
    highlightNote: 'Especialista em bolsa americana (ações/ETFs) com conta e cartão em dólar.',
  },
  {
    id: 'btg_global',
    name: 'BTG Conta Internacional',
    badge: 'Banco de Invest.',
    category: 'broker',
    defaultSpreadPct: 1.5,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: true,
    highlightNote: 'Integrada ao ecossistema de investimentos e banking do BTG Pactual.',
  },
  {
    id: 'nomad',
    name: 'Nomad',
    badge: 'EUA & Nomad Pass',
    category: 'global_account',
    defaultSpreadPct: 2.0,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: true,
    tiers: [
      { id: 'n1', label: 'Nível 1 (2,0%)', spreadPct: 2.0 },
      { id: 'n2', label: 'Nível 2 (1,8%)', spreadPct: 1.8 },
      { id: 'n3', label: 'Nível 3 (1,5%)', spreadPct: 1.5 },
      { id: 'n4', label: 'Nível 4 (1,2%)', spreadPct: 1.2 },
      { id: 'n5', label: 'Nível 5 (1,0%)', spreadPct: 1.0 },
    ],
    highlightNote: 'O spread cai até 1% conforme você sobe de nível no Nomad Pass + Sala VIP GRU.',
  },
  {
    id: 'c6_global',
    name: 'C6 Conta Global',
    badge: 'Dólar & Euro',
    category: 'global_account',
    defaultSpreadPct: 2.0,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: false,
    tiers: [
      { id: 'padrao', label: 'Padrão (2,00%)', spreadPct: 2.0 },
      { id: 'carbon', label: 'C6 Carbon / Promo (0,90%)', spreadPct: 0.9 },
    ],
    highlightNote: 'Prática para correntistas C6, com spread reduzido para clientes Carbon.',
  },
  {
    id: 'cartao_credito_br',
    name: 'Cartão de Crédito Tradicional (BR)',
    badge: 'Comparativo',
    category: 'reference',
    defaultSpreadPct: 4.5,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: true,
    forcedIofPct: 3.5,
    highlightNote: 'Referência de quanto custaria passar direto no cartão brasileiro comum.',
  },
  {
    id: 'casa_cambio_especie',
    name: 'Casa de Câmbio (Dólar em Espécie)',
    badge: 'Papel-Moeda',
    category: 'reference',
    defaultSpreadPct: 5.5,
    fixedFeeBrl: 0,
    supportsTravel: true,
    supportsInvest: false,
    forcedIofPct: 3.5,
    highlightNote: 'Referência média de compra de notas físicas em corretoras de turismo.',
  },
];

export interface ComputedPlatformQuote {
  platform: DollarPlatformConfig;
  commercialRate: number;
  spreadPct: number;
  iofPct: number;
  rateWithSpread: number;
  vetPerUsd: number;
  brlTotal: number;
  usdReceived: number;
  isBestOption: boolean;
  isReference: boolean;
  savingsVsCreditCardBrl: number;
  extraCostVsBestBrl: number;
}

function round(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function computePlatformQuotes(params: {
  commercialRate: number;
  inputMode: 'BRL' | 'USD';
  inputAmount: number;
  purpose: DollarPurpose;
  customSpreads?: Record<string, number>;
  customIofTravel?: number | null;
  customIofInvest?: number | null;
}): ComputedPlatformQuote[] {
  const {
    commercialRate,
    inputMode,
    purpose,
    customSpreads = {},
    customIofTravel,
    customIofInvest,
  } = params;

  const safeAmount = Math.max(1, Number.isFinite(params.inputAmount) ? params.inputAmount : 1000);
  const safeRate = commercialRate > 0 ? commercialRate : 5.6;

  const baseIofPct =
    purpose === 'invest'
      ? typeof customIofInvest === 'number'
        ? customIofInvest
        : DEFAULT_IOF_INVEST_PCT
      : typeof customIofTravel === 'number'
        ? customIofTravel
        : DEFAULT_IOF_TRAVEL_PCT;

  const applicablePlatforms = DOLLAR_PLATFORMS.filter((p) =>
    purpose === 'invest' ? p.supportsInvest : p.supportsTravel
  );

  const rawList = applicablePlatforms.map((platform) => {
    const spreadPct =
      typeof customSpreads[platform.id] === 'number' &&
      Number.isFinite(customSpreads[platform.id]) &&
      customSpreads[platform.id] >= 0
        ? customSpreads[platform.id]
        : platform.defaultSpreadPct;

    const iofPct =
      typeof platform.forcedIofPct === 'number' ? platform.forcedIofPct : baseIofPct;

    const rateWithSpread = safeRate * (1 + spreadPct / 100);
    const unitRateWithTax = rateWithSpread * (1 + iofPct / 100);

    let brlTotal: number;
    let usdReceived: number;
    let vetPerUsd: number;

    if (inputMode === 'BRL') {
      brlTotal = safeAmount;
      const netBrl = Math.max(0, safeAmount - platform.fixedFeeBrl);
      usdReceived = unitRateWithTax > 0 ? netBrl / unitRateWithTax : 0;
      vetPerUsd = usdReceived > 0 ? brlTotal / usdReceived : unitRateWithTax;
    } else {
      usdReceived = safeAmount;
      brlTotal = safeAmount * unitRateWithTax + platform.fixedFeeBrl;
      vetPerUsd = brlTotal / safeAmount;
    }

    return {
      platform,
      commercialRate: safeRate,
      spreadPct: round(spreadPct, 2),
      iofPct: round(iofPct, 2),
      rateWithSpread: round(rateWithSpread, 4),
      vetPerUsd: round(vetPerUsd, 4),
      brlTotal: round(brlTotal, 2),
      usdReceived: round(usdReceived, 2),
      isBestOption: false,
      isReference: platform.category === 'reference',
      savingsVsCreditCardBrl: 0,
      extraCostVsBestBrl: 0,
    };
  });

  rawList.sort((a, b) => a.vetPerUsd - b.vetPerUsd);

  const bestNonRef = rawList.find((item) => !item.isReference) ?? rawList[0];
  const creditCardRef = rawList.find((item) => item.platform.id === 'cartao_credito_br');

  return rawList.map((item) => {
    const isBestOption = Boolean(bestNonRef && item.platform.id === bestNonRef.platform.id);

    // Economia equivalente em reais para a mesma quantidade de dólares
    const creditCardEquivalentBrl = creditCardRef
      ? item.usdReceived * creditCardRef.vetPerUsd
      : item.brlTotal;

    const bestEquivalentBrl = bestNonRef
      ? item.usdReceived * bestNonRef.vetPerUsd
      : item.brlTotal;

    return {
      ...item,
      isBestOption,
      savingsVsCreditCardBrl: round(creditCardEquivalentBrl - item.brlTotal, 2),
      extraCostVsBestBrl: round(Math.max(0, item.brlTotal - bestEquivalentBrl), 2),
    };
  });
}
