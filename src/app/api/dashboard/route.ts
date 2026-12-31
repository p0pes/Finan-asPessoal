import { NextRequest, NextResponse } from 'next/server';
import { fetchCdiRate } from '@/lib/bcb-cdi';
import {
  getCachedRawSync,
  getProfileSettings,
  getUserPluggyCredentials,
  listUserCommitments,
  saveCachedRawSync,
} from '@/lib/db';
import { buildDashboardPayload } from '@/lib/finance-engine';
import {
  fetchPluggySnapshot,
  MANUAL_READ_COOLDOWN_MS,
  type RawPluggySnapshot,
} from '@/lib/pluggy';
import { getAuthenticatedContext } from '@/lib/supabase/server';
import type { CdiRateInfo, SyncNotice } from '@/types/finance';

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

function formatAgePt(iso: string | null, nowMs: number): string {
  if (!iso) return 'sem data';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return 'sem data';
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin}min`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  return `há ${days}d`;
}

function buildBankAgesSummary(snapshot: RawPluggySnapshot, nowMs: number): string {
  if (!snapshot.banks.length) return '';
  return snapshot.banks
    .map((b) => `${b.bankLabel} (${formatAgePt(b.lastUpdatedAt, nowMs)})`)
    .join(', ');
}

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const { supabase, user } = auth;
  const fallbackName = deriveFallbackName(user.email, user.user_metadata?.full_name);
  const nowMs = Date.now();

  try {
    const forceRefresh = req.nextUrl.searchParams.get('refresh') === '1';
    const [settings, credentials, cached, commitments] = await Promise.all([
      getProfileSettings(supabase, user.id, fallbackName),
      getUserPluggyCredentials(supabase, user.id),
      getCachedRawSync<CachedBundle>(supabase, user.id),
      listUserCommitments(supabase, user.id),
    ]);

    if (!credentials) {
      const cdi = await fetchCdiRate();
      const payload = buildDashboardPayload({
        snapshot: { banks: [] },
        cdi,
        settings,
        commitments,
        syncedAt: new Date(nowMs).toISOString(),
        fromCache: false,
      });
      return NextResponse.json({
        ...payload,
        syncNotice: {
          kind: 'info',
          message: 'Nenhum banco conectado ainda. Configure suas chaves da Pluggy.',
          nextBankSyncAt: null,
          remainingMs: 0,
          triggeredBanks: [],
        } satisfies SyncNotice,
      });
    }

    const cacheAgeMs = cached ? nowMs - new Date(cached.syncedAt).getTime() : Infinity;

    if (forceRefresh && cached && cacheAgeMs < MANUAL_READ_COOLDOWN_MS) {
      const remainingMs = Math.max(0, MANUAL_READ_COOLDOWN_MS - cacheAgeMs);
      const remainingSec = Math.max(1, Math.ceil(remainingMs / 1000));
      const payload = buildDashboardPayload({
        snapshot: cached.payload.snapshot,
        cdi: cached.payload.cdi,
        settings,
        commitments,
        syncedAt: cached.syncedAt,
        fromCache: true,
      });
      const summary = buildBankAgesSummary(cached.payload.snapshot, nowMs);
      return NextResponse.json({
        ...payload,
        syncNotice: {
          kind: 'cooldown',
          message: `Leitura feita há poucos segundos. Você pode consultar a Pluggy novamente em ${remainingSec}s. Última coleta dos bancos: ${summary}.`,
          nextBankSyncAt: new Date(nowMs + remainingMs).toISOString(),
          remainingMs,
          triggeredBanks: [],
        } satisfies SyncNotice,
      });
    }

    const isFresh = cached && !forceRefresh && cacheAgeMs < CACHE_TTL_MS;

    if (isFresh && cached) {
      const payload = buildDashboardPayload({
        snapshot: cached.payload.snapshot,
        cdi: cached.payload.cdi,
        settings,
        commitments,
        syncedAt: cached.syncedAt,
        fromCache: true,
      });
      return NextResponse.json({
        ...payload,
        syncNotice: {
          kind: 'info',
          message: `Dados carregados do cache. Última coleta dos bancos: ${buildBankAgesSummary(cached.payload.snapshot, nowMs)}.`,
          nextBankSyncAt: null,
          remainingMs: 0,
          triggeredBanks: [],
        } satisfies SyncNotice,
      });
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
      commitments,
      syncedAt,
      fromCache: false,
    });

    const summary = buildBankAgesSummary(snapshot, Date.now());
    return NextResponse.json({
      ...payload,
      syncNotice: {
        kind: 'updated',
        message: `Dados atualizados da Pluggy! Última coleta nos bancos: ${summary}. No plano gratuito Meu Pluggy, a coleta no banco acontece 1x/dia ou manualmente em meu.pluggy.ai.`,
        nextBankSyncAt: new Date(Date.now() + MANUAL_READ_COOLDOWN_MS).toISOString(),
        remainingMs: MANUAL_READ_COOLDOWN_MS,
        triggeredBanks: snapshot.banks.map((b) => b.bankLabel),
      } satisfies SyncNotice,
    });
  } catch (err) {
    const [cached, commitments] = await Promise.all([
      getCachedRawSync<CachedBundle>(supabase, user.id).catch(() => null),
      listUserCommitments(supabase, user.id).catch(() => []),
    ]);
    if (cached) {
      const settings = await getProfileSettings(supabase, user.id, fallbackName);
      const payload = buildDashboardPayload({
        snapshot: cached.payload.snapshot,
        cdi: cached.payload.cdi,
        settings,
        commitments,
        syncedAt: cached.syncedAt,
        fromCache: true,
      });
      return NextResponse.json({
        ...payload,
        syncNotice: {
          kind: 'blocked',
          message:
            err instanceof Error
              ? `Erro ao sincronizar agora: ${err.message}`
              : 'Erro ao sincronizar agora.',
          nextBankSyncAt: null,
          remainingMs: 0,
          triggeredBanks: [],
        } satisfies SyncNotice,
      });
    }

    const message =
      err instanceof Error ? err.message : 'Erro inesperado ao carregar dados.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
