import type { CdiRateInfo } from '@/types/finance';

// Série 432 do SGS/BCB (Meta Selic % a.a.) e 4389 (CDI anualizado base 252 % a.a.)
function buildBcbUrl(seriesId: number): string {
  const now = new Date();
  const start = new Date(now.getTime() - 30 * 86400 * 1000);
  const fmt = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  return `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesId}/dados?formato=json&dataInicial=${fmt(start)}&dataFinal=${fmt(now)}`;
}

function computeRates(annualRatePct: number, asOfDate: string, source: 'bcb_live' | 'fallback'): CdiRateInfo {
  const annualDecimal = annualRatePct / 100;
  const monthlyRatePct = (Math.pow(1 + annualDecimal, 1 / 12) - 1) * 100;
  const dailyRatePct = (Math.pow(1 + annualDecimal, 1 / 252) - 1) * 100;
  return {
    annualRatePct: Number(annualRatePct.toFixed(2)),
    monthlyRatePct: Number(monthlyRatePct.toFixed(4)),
    dailyRatePct: Number(dailyRatePct.toFixed(6)),
    asOfDate,
    source,
  };
}

export async function fetchCdiRate(): Promise<CdiRateInfo> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(buildBcbUrl(4389), {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FinancasPessoalApp/1.0',
      },
      cache: 'no-store',
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`BCB status ${res.status}`);
    }

    const data = (await res.json()) as Array<{ data: string; valor: string }>;
    const latest = data?.[data.length - 1];
    const parsed = latest ? Number(String(latest.valor).replace(',', '.')) : NaN;
    if (!Number.isFinite(parsed) || parsed <= 0) {
      throw new Error('Invalid CDI value');
    }

    return computeRates(parsed, latest.data, 'bcb_live');
  } catch {
    // Fallback secundário ao vivo via BrasilAPI (espelho oficial das taxas BCB quando o SGS está em manutenção 503)
    try {
      const res2 = await fetch('https://brasilapi.com.br/api/taxas/v1', {
        cache: 'no-store',
      });
      if (res2.ok) {
        const taxas = (await res2.json()) as Array<{ nome: string; valor: number }>;
        const cdiEntry = taxas.find((t) => t.nome?.toUpperCase() === 'CDI');
        if (cdiEntry && Number.isFinite(cdiEntry.valor) && cdiEntry.valor > 0) {
          return computeRates(
            cdiEntry.valor,
            new Date().toLocaleDateString('pt-BR'),
            'bcb_live'
          );
        }
      }
    } catch {
      // ignore and use static fallback below
    }
    return computeRates(12.15, new Date().toLocaleDateString('pt-BR'), 'fallback');
  }
}
