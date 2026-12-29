import { NextRequest, NextResponse } from 'next/server';
import { fetchCdiRate } from '@/lib/bcb-cdi';
import {
  getCachedRawSync,
  getProfileSettings,
  getUserPluggyCredentials,
  saveCachedRawSync,
} from '@/lib/db';
import { buildDashboardPayload } from '@/lib/finance-engine';
import { fetchPluggySnapshot, type RawPluggySnapshot } from '@/lib/pluggy';
import { getAuthenticatedContext } from '@/lib/supabase/server';
import type { CdiRateInfo } from '@/types/finance';

interface CachedBundle {
  snapshot: RawPluggySnapshot;
  cdi: CdiRateInfo;
}

const CACHE_TTL_MS = 15 * 60 * 1000;

function deriveFallbackName(email?: string | null, fullName?: unknown): string {
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim();
  if (email) return email.split('@')[0];
  return 'Usuário';
}

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const { supabase, user } = auth;
  const fallbackName = deriveFallbackName(user.email, user.user_metadata?.full_name);

  try {
    const forceRefresh = req.nextUrl.searchParams.get('refresh') === '1';
    const [settings, credentials, cached] = await Promise.all([
      getProfileSettings(supabase, user.id, fallbackName),
      getUserPluggyCredentials(supabase, user.id),
      getCachedRawSync<CachedBundle>(supabase, user.id),
    ]);

    if (!credentials) {
      const cdi = await fetchCdiRate();
      const payload = buildDashboardPayload({
        snapshot: { banks: [] },
        cdi,
        settings,
        syncedAt: new Date().toISOString(),
        fromCache: false,
      });
      return NextResponse.json(payload);
    }

    const isFresh =
      cached &&
      !forceRefresh &&
      Date.now() - new Date(cached.syncedAt).getTime() < CACHE_TTL_MS;

    if (isFresh && cached) {
      const payload = buildDashboardPayload({
        snapshot: cached.payload.snapshot,
        cdi: cached.payload.cdi,
        settings,
        syncedAt: cached.syncedAt,
        fromCache: true,
      });
      return NextResponse.json(payload);
    }

    const [snapshot, cdi] = await Promise.all([
      fetchPluggySnapshot(credentials),
      fetchCdiRate(),
    ]);

    const syncedAt = new Date().toISOString();
    await saveCachedRawSync<CachedBundle>(supabase, user.id, syncedAt, {
      snapshot,
      cdi,
    });

    const payload = buildDashboardPayload({
      snapshot,
      cdi,
      settings,
      syncedAt,
      fromCache: false,
    });

    return NextResponse.json(payload);
  } catch (err) {
    const cached = await getCachedRawSync<CachedBundle>(supabase, user.id).catch(
      () => null
    );
    if (cached) {
      const settings = await getProfileSettings(supabase, user.id, fallbackName);
      const payload = buildDashboardPayload({
        snapshot: cached.payload.snapshot,
        cdi: cached.payload.cdi,
        settings,
        syncedAt: cached.syncedAt,
        fromCache: true,
      });
      return NextResponse.json(payload);
    }

    const message =
      err instanceof Error ? err.message : 'Erro inesperado ao carregar dados.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
