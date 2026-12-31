import { NextRequest, NextResponse } from 'next/server';
import {
  getUserDollarPreferences,
  listUserDollarPurchases,
} from '@/lib/db';
import { fetchDollarQuotePayload } from '@/lib/dollar';
import { getAuthenticatedContext } from '@/lib/supabase/server';
import type { DollarRangeKey } from '@/types/finance';

const VALID_RANGES: DollarRangeKey[] = ['1D', '5D', '15D', '1M', '3M', '6M', '1A'];

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const rawRange = (req.nextUrl.searchParams.get('range') ?? '1M').toUpperCase();
    const range: DollarRangeKey = VALID_RANGES.includes(rawRange as DollarRangeKey)
      ? (rawRange as DollarRangeKey)
      : '1M';
    const forceRefresh = req.nextUrl.searchParams.get('refresh') === '1';
    const onlyQuote = req.nextUrl.searchParams.get('onlyQuote') === '1';

    if (onlyQuote) {
      const quote = await fetchDollarQuotePayload(range, forceRefresh);
      return NextResponse.json({ quote });
    }

    const [quote, preferences, purchases] = await Promise.all([
      fetchDollarQuotePayload(range, forceRefresh),
      getUserDollarPreferences(auth.supabase, auth.user.id),
      listUserDollarPurchases(auth.supabase, auth.user.id),
    ]);

    return NextResponse.json({ quote, preferences, purchases });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao consultar dados do dólar.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
