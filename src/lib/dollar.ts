import type {
  DollarHistoryPoint,
  DollarPeriodStats,
  DollarQuotePayload,
  DollarRangeKey,
} from '@/types/finance';

const SHORT_MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const quoteCache = new Map<string, CacheEntry<DollarQuotePayload>>();

const RANGE_DAYS: Record<DollarRangeKey, number> = {
  '1D': 1,
  '5D': 7,
  '15D': 18,
  '1M': 32,
  '3M': 92,
  '6M': 185,
  '1A': 365,
};

const RANGE_HUMAN_LABEL: Record<DollarRangeKey, string> = {
  '1D': 'hoje',
  '5D': 'nos últimos 5 dias úteis',
  '15D': 'nos últimos 15 dias',
  '1M': 'nos últimos 30 dias',
  '3M': 'nos últimos 3 meses',
  '6M': 'nos últimos 6 meses',
  '1A': 'nos últimos 12 meses',
};

function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function formatDayMonthLabel(date: Date, includeYear = false): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = SHORT_MONTHS_PT[date.getMonth()] ?? '';
  if (includeYear) {
    return `${month}/${String(date.getFullYear()).slice(2)}`;
  }
  return `${day}/${month}`;
}

function formatFullDateLabel(date: Date, withTime = false): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = SHORT_MONTHS_PT[date.getMonth()] ?? '';
  const year = date.getFullYear();
  if (withTime) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${day} ${month} ${year}, ${hh}:${mm}`;
  }
  return `${day} de ${month} de ${year}`;
}

interface AwesomeRawItem {
  bid?: string;
  ask?: string;
  high?: string;
  low?: string;
  varBid?: string;
  pctChange?: string;
  timestamp?: string;
  create_date?: string;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 7000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FinancasPessoal/1.0',
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} em ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface CurrentSpotQuote {
  bid: number;
  ask: number;
  high: number;
  low: number;
  changeValue: number;
  changePct: number;
  ptaxBid: number | null;
  ptaxAsk: number | null;
  asOf: string;
  source: 'awesomeapi' | 'frankfurter' | 'bcb' | 'fallback';
}

async function fetchCurrentSpotQuote(): Promise<CurrentSpotQuote> {
  // Camada 1: AwesomeAPI (Comercial + PTAX)
  try {
    const data = await fetchJsonWithTimeout<{
      USDBRL?: AwesomeRawItem;
      USDBRLPTAX?: AwesomeRawItem;
    }>('https://economia.awesomeapi.com.br/json/last/USD-BRL,USD-BRLPTAX');

    const spot = data.USDBRL;
    if (spot?.bid) {
      const bid = Number(spot.bid);
      const ask = Number(spot.ask ?? spot.bid);
      const high = Number(spot.high ?? bid);
      const low = Number(spot.low ?? bid);
      const changeValue = Number(spot.varBid ?? 0);
      const changePct = Number(spot.pctChange ?? 0);
      const ptaxBid = data.USDBRLPTAX?.bid ? Number(data.USDBRLPTAX.bid) : null;
      const ptaxAsk = data.USDBRLPTAX?.ask ? Number(data.USDBRLPTAX.ask) : null;
      const ts = spot.timestamp ? Number(spot.timestamp) * 1000 : Date.now();

      if (Number.isFinite(bid) && bid > 1) {
        return {
          bid: round4(bid),
          ask: round4(ask),
          high: round4(high),
          low: round4(low),
          changeValue: round4(changeValue),
          changePct: round2(changePct),
          ptaxBid: ptaxBid && Number.isFinite(ptaxBid) ? round4(ptaxBid) : null,
          ptaxAsk: ptaxAsk && Number.isFinite(ptaxAsk) ? round4(ptaxAsk) : null,
          asOf: new Date(ts).toISOString(),
          source: 'awesomeapi',
        };
      }
    }
  } catch {
    // Segue para fallback
  }

  // Camada 2: Frankfurter API (BCE)
  try {
    const ff = await fetchJsonWithTimeout<{
      date?: string;
      rates?: { BRL?: number };
    }>('https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL');

    const brl = ff.rates?.BRL;
    if (typeof brl === 'number' && brl > 1) {
      const rate = round4(brl);
      return {
        bid: rate,
        ask: rate,
        high: rate,
        low: rate,
        changeValue: 0,
        changePct: 0,
        ptaxBid: rate,
        ptaxAsk: rate,
        asOf: ff.date ? new Date(`${ff.date}T18:00:00Z`).toISOString() : new Date().toISOString(),
        source: 'frankfurter',
      };
    }
  } catch {
    // Segue para fallback BCB
  }

  // Camada 3: BCB Olinda PTAX (últimos 7 dias para garantir dia útil)
  try {
    const end = new Date();
    const start = new Date(end.getTime() - 7 * 86400_000);
    const fmtOdata = (d: Date) =>
      `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${d.getFullYear()}`;
    const url = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial='${fmtOdata(start)}'&@dataFinalCotacao='${fmtOdata(end)}'&$format=json`;
    const bcb = await fetchJsonWithTimeout<{
      value?: Array<{ cotacaoCompra: number; cotacaoVenda: number; dataHoraCotacao: string }>;
    }>(url);

    const last = bcb.value?.[bcb.value.length - 1];
    if (last && last.cotacaoVenda > 1) {
      const bid = round4(last.cotacaoCompra);
      const ask = round4(last.cotacaoVenda);
      return {
        bid,
        ask,
        high: ask,
        low: bid,
        changeValue: 0,
        changePct: 0,
        ptaxBid: bid,
        ptaxAsk: ask,
        asOf: new Date().toISOString(),
        source: 'bcb',
      };
    }
  } catch {
    // Último fallback seguro estático para nunca quebrar a UI
  }

  return {
    bid: 5.65,
    ask: 5.66,
    high: 5.69,
    low: 5.61,
    changeValue: 0,
    changePct: 0,
    ptaxBid: 5.65,
    ptaxAsk: 5.66,
    asOf: new Date().toISOString(),
    source: 'fallback',
  };
}

async function fetchHistoryForRange(
  range: DollarRangeKey,
  spot: CurrentSpotQuote
): Promise<DollarHistoryPoint[]> {
  // Caso 1D: busca pontos intraday da AwesomeAPI
  if (range === '1D') {
    try {
      const items = await fetchJsonWithTimeout<AwesomeRawItem[]>(
        'https://economia.awesomeapi.com.br/json/USD-BRL/48'
      );
      if (Array.isArray(items) && items.length >= 2) {
        const seen = new Set<string>();
        const points: DollarHistoryPoint[] = [];

        for (const item of items) {
          const tsSec = Number(item.timestamp ?? 0);
          const bid = Number(item.bid ?? 0);
          if (!tsSec || !Number.isFinite(bid) || bid <= 1) continue;
          const date = new Date(tsSec * 1000);
          const minuteBucket = `${date.getFullYear()}-${String(
            date.getMonth() + 1
          ).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(
            date.getHours()
          ).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

          if (seen.has(minuteBucket)) continue;
          seen.add(minuteBucket);

          const hh = String(date.getHours()).padStart(2, '0');
          const mm = String(date.getMinutes()).padStart(2, '0');

          points.push({
            timestamp: tsSec * 1000,
            dateKey: minuteBucket,
            label: `${hh}:${mm}`,
            fullLabel: formatFullDateLabel(date, true),
            bid: round4(bid),
            ask: round4(Number(item.ask ?? bid)),
            high: round4(Number(item.high ?? bid)),
            low: round4(Number(item.low ?? bid)),
          });
        }

        points.sort((a, b) => a.timestamp - b.timestamp);
        if (points.length >= 3) {
          return points;
        }
      }
    } catch {
      // Cai para série diária curta abaixo (útil em fins de semana/feriados)
    }
  }

  const targetDays = range === '1D' ? 5 : RANGE_DAYS[range];
  const includeYear = range === '6M' || range === '1A';

  // Camada primária para séries diárias: AwesomeAPI /json/daily/USD-BRL/{N}
  try {
    const fetchCount = Math.min(360, targetDays);
    const items = await fetchJsonWithTimeout<AwesomeRawItem[]>(
      `https://economia.awesomeapi.com.br/json/daily/USD-BRL/${fetchCount}`
    );

    if (Array.isArray(items) && items.length >= 2) {
      const byDay = new Map<string, DollarHistoryPoint>();

      for (const item of items) {
        const tsSec = Number(item.timestamp ?? 0);
        const bid = Number(item.bid ?? 0);
        if (!tsSec || !Number.isFinite(bid) || bid <= 1) continue;
        const date = new Date(tsSec * 1000);
        const dayKey = date.toISOString().slice(0, 10);

        if (!byDay.has(dayKey)) {
          byDay.set(dayKey, {
            timestamp: tsSec * 1000,
            dateKey: dayKey,
            label: formatDayMonthLabel(date, includeYear),
            fullLabel: formatFullDateLabel(date, false),
            bid: round4(bid),
            ask: round4(Number(item.ask ?? bid)),
            high: round4(Number(item.high ?? bid)),
            low: round4(Number(item.low ?? bid)),
          });
        }
      }

      const points = Array.from(byDay.values()).sort((a, b) => a.timestamp - b.timestamp);
      const sliced = range === '5D' ? points.slice(-5) : points;
      if (sliced.length >= 2) {
        return sliced;
      }
    }
  } catch {
    // Cai para Frankfurter / BCB
  }

  // Fallback de série histórica: Frankfurter API (suporta qualquer janela YYYY-MM-DD..YYYY-MM-DD)
  try {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - Math.max(7, targetDays) * 86400_000);
    const startIso = startDate.toISOString().slice(0, 10);
    const endIso = endDate.toISOString().slice(0, 10);

    const ff = await fetchJsonWithTimeout<{
      rates?: Record<string, { BRL?: number }>;
    }>(`https://api.frankfurter.dev/v1/${startIso}..${endIso}?base=USD&symbols=BRL`);

    if (ff.rates) {
      const points: DollarHistoryPoint[] = Object.entries(ff.rates)
        .filter(([, val]) => typeof val?.BRL === 'number' && val.BRL > 1)
        .map(([dayKey, val]) => {
          const rate = round4(val.BRL!);
          const date = new Date(`${dayKey}T15:00:00Z`);
          return {
            timestamp: date.getTime(),
            dateKey: dayKey,
            label: formatDayMonthLabel(date, includeYear),
            fullLabel: formatFullDateLabel(date, false),
            bid: rate,
            ask: rate,
            high: rate,
            low: rate,
          };
        })
        .sort((a, b) => a.timestamp - b.timestamp);

      // Garante ponto atual no final
      if (points.length > 0) {
        const todayKey = new Date().toISOString().slice(0, 10);
        if (points[points.length - 1].dateKey !== todayKey) {
          const now = new Date();
          points.push({
            timestamp: now.getTime(),
            dateKey: todayKey,
            label: formatDayMonthLabel(now, includeYear),
            fullLabel: formatFullDateLabel(now, false),
            bid: spot.bid,
            ask: spot.ask,
            high: spot.high,
            low: spot.low,
          });
        }
        return range === '5D' ? points.slice(-5) : points;
      }
    }
  } catch {
    // Cai para fallback BCB Olinda
  }

  // Fallback 3: BCB Olinda PTAX Período
  try {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - Math.max(7, targetDays) * 86400_000);
    const fmtOdata = (d: Date) =>
      `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${d.getFullYear()}`;
    const url = `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial='${fmtOdata(startDate)}'&@dataFinalCotacao='${fmtOdata(endDate)}'&$format=json`;
    const bcb = await fetchJsonWithTimeout<{
      value?: Array<{ cotacaoCompra: number; cotacaoVenda: number; dataHoraCotacao: string }>;
    }>(url);

    if (bcb.value && bcb.value.length > 0) {
      const byDay = new Map<string, DollarHistoryPoint>();
      for (const row of bcb.value) {
        const dayKey = row.dataHoraCotacao.slice(0, 10);
        const date = new Date(`${dayKey}T15:00:00Z`);
        const bid = round4(row.cotacaoCompra);
        const ask = round4(row.cotacaoVenda);
        byDay.set(dayKey, {
          timestamp: date.getTime(),
          dateKey: dayKey,
          label: formatDayMonthLabel(date, includeYear),
          fullLabel: formatFullDateLabel(date, false),
          bid,
          ask,
          high: ask,
          low: bid,
        });
      }
      const pts = Array.from(byDay.values()).sort((a, b) => a.timestamp - b.timestamp);
      if (pts.length > 0) return range === '5D' ? pts.slice(-5) : pts;
    }
  } catch {
    // Último fallback sintético baseado no spot
  }

  const now = new Date();
  return [
    {
      timestamp: now.getTime() - 86400_000,
      dateKey: new Date(now.getTime() - 86400_000).toISOString().slice(0, 10),
      label: 'Ontem',
      fullLabel: 'Fechamento anterior',
      bid: spot.low,
      ask: spot.bid,
      high: spot.high,
      low: spot.low,
    },
    {
      timestamp: now.getTime(),
      dateKey: now.toISOString().slice(0, 10),
      label: 'Agora',
      fullLabel: formatFullDateLabel(now, true),
      bid: spot.bid,
      ask: spot.ask,
      high: spot.high,
      low: spot.low,
    },
  ];
}

function computePeriodStats(
  range: DollarRangeKey,
  currentBid: number,
  history: DollarHistoryPoint[]
): DollarPeriodStats {
  if (!history.length) {
    return {
      min: currentBid,
      max: currentBid,
      avg: currentBid,
      changePct: 0,
      vsAvgPct: 0,
      thermometer: 'near_avg',
      summaryText: 'Cotação alinhada à média recente.',
    };
  }

  let min = Infinity;
  let max = -Infinity;
  let sum = 0;

  for (const pt of history) {
    const candidateLow = pt.low > 0 ? Math.min(pt.bid, pt.low) : pt.bid;
    const candidateHigh = pt.high > 0 ? Math.max(pt.bid, pt.high) : pt.bid;
    if (candidateLow < min) min = candidateLow;
    if (candidateHigh > max) max = candidateHigh;
    sum += pt.bid;
  }

  min = Math.min(min, currentBid);
  max = Math.max(max, currentBid);
  const avg = round4(sum / history.length);
  const firstBid = history[0].bid || currentBid;
  const changePct = firstBid > 0 ? round2(((currentBid - firstBid) / firstBid) * 100) : 0;
  const vsAvgPct = avg > 0 ? round2(((currentBid - avg) / avg) * 100) : 0;

  const periodLabel = RANGE_HUMAN_LABEL[range];
  let thermometer: DollarPeriodStats['thermometer'] = 'near_avg';
  let summaryText: string;

  if (vsAvgPct <= -0.8) {
    thermometer = 'below_avg';
    summaryText = `O dólar hoje está ${Math.abs(vsAvgPct).toLocaleString('pt-BR')}% abaixo da média ${periodLabel} — patamar favorável para comprar aos poucos.`;
  } else if (vsAvgPct >= 0.8) {
    thermometer = 'above_avg';
    summaryText = `O dólar hoje está ${vsAvgPct.toLocaleString('pt-BR')}% acima da média ${periodLabel} — se não tiver urgência, considere parcelar suas compras de câmbio.`;
  } else {
    thermometer = 'near_avg';
    summaryText = `Cotação próxima da média ${periodLabel} (variação de ${vsAvgPct > 0 ? '+' : ''}${vsAvgPct.toLocaleString('pt-BR')}% em relação à média).`;
  }

  return {
    min: round4(min),
    max: round4(max),
    avg,
    changePct,
    vsAvgPct,
    thermometer,
    summaryText,
  };
}

export async function fetchDollarQuotePayload(
  range: DollarRangeKey = '1M',
  forceRefresh = false
): Promise<DollarQuotePayload> {
  const validRanges: DollarRangeKey[] = ['1D', '5D', '15D', '1M', '3M', '6M', '1A'];
  const safeRange: DollarRangeKey = validRanges.includes(range) ? range : '1M';
  const cacheKey = `usd_brl_${safeRange}`;
  const now = Date.now();

  if (!forceRefresh) {
    const cached = quoteCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }
  }

  const spot = await fetchCurrentSpotQuote();
  const history = await fetchHistoryForRange(safeRange, spot);
  const periodStats = computePeriodStats(safeRange, spot.bid, history);

  const payload: DollarQuotePayload = {
    commercialBid: spot.bid,
    commercialAsk: spot.ask,
    dayHigh: spot.high,
    dayLow: spot.low,
    dayChangeValue: spot.changeValue,
    dayChangePct: spot.changePct,
    ptaxBid: spot.ptaxBid,
    ptaxAsk: spot.ptaxAsk,
    asOf: spot.asOf,
    source: spot.source,
    range: safeRange,
    history,
    periodStats,
  };

  const ttlMs = safeRange === '1D' ? 3 * 60 * 1000 : 15 * 60 * 1000;
  quoteCache.set(cacheKey, {
    expiresAt: now + ttlMs,
    value: payload,
  });

  return payload;
}
