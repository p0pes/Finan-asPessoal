import { NextRequest, NextResponse } from 'next/server';
import { fetchCdiRate } from '@/lib/bcb-cdi';
import {
  getCachedRawSync,
  getProfileSettings,
  getUserPluggyCredentials,
  saveCachedRawSync,
} from '@/lib/db';
import { buildDashboardPayload } from '@/lib/finance-engine';
import {
  BANK_SYNC_INTERVAL_MS,
  fetchPluggySnapshot,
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

function formatRemainingPt(ms: number): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}min`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}min`;
}

function formatHourPt(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Sao_Paulo',
    });
  } catch {
    return '';
  }
}

function buildSyncNoticeFromSnapshot(
  snapshot: RawPluggySnapshot,
  nowMs = Date.now()
): SyncNotice {
  const banks = snapshot.banks ?? [];
  if (banks.length === 0) {
    return {
      kind: 'info',
      message: 'Nenhum banco conectado ainda. Configure suas chaves da Pluggy.',
      nextBankSyncAt: null,
      remainingMs: 0,
      triggeredBanks: [],
    };
  }

  const triggeredBanks = banks
    .filter((b) => b.syncAttempt?.status === 'triggered')
    .map((b) => b.bankLabel);

  const rejectedBanks = banks.filter((b) => b.syncAttempt?.status === 'rejected');
  const cooldownBanks = banks.filter((b) => b.syncAttempt?.status === 'cooldown');

  // Calcula o próximo horário mais cedo em que algum banco poderá atualizar novamente
  const nextCandidates = banks
    .map((b) => {
      if (b.syncAttempt?.nextAllowedAt) {
        return new Date(b.syncAttempt.nextAllowedAt).getTime();
      }
      if (b.lastUpdatedAt) {
        return new Date(b.lastUpdatedAt).getTime() + BANK_SYNC_INTERVAL_MS;
      }
      return NaN;
    })
    .filter((ts) => Number.isFinite(ts) && ts > nowMs);

  const earliestNextMs = nextCandidates.length > 0 ? Math.min(...nextCandidates) : null;
  const remainingMs = earliestNextMs ? Math.max(0, earliestNextMs - nowMs) : 0;
  const nextBankSyncAt = earliestNextMs ? new Date(earliestNextMs).toISOString() : null;

  if (triggeredBanks.length > 0) {
    const suffix =
      rejectedBanks.length > 0
        ? ` (${rejectedBanks.map((b) => b.bankLabel).join(', ')} não liberaram atualização agora.)`
        : '';
    return {
      kind: 'updated',
      message: `Nova coleta solicitada para: ${triggeredBanks.join(', ')}.${suffix}`,
      nextBankSyncAt,
      remainingMs,
      triggeredBanks,
    };
  }

  if (rejectedBanks.length > 0) {
    const firstErr = rejectedBanks[0].syncAttempt;
    const statusLabel = firstErr?.httpStatus ? `HTTP ${firstErr.httpStatus}` : '';
    const detail = firstErr?.errorMessage ? `: ${firstErr.errorMessage}` : '';
    const isFrequency = firstErr?.httpStatus === 409 || firstErr?.httpStatus === 429;
    const isForbidden =
      firstErr?.httpStatus === 401 ||
      firstErr?.httpStatus === 403 ||
      firstErr?.httpStatus === 400;

    let msg: string;
    if (isFrequency) {
      msg = `A Pluggy bloqueou nova coleta por limite de frequência (${statusLabel}). Tente novamente${
        remainingMs > 0 && nextBankSyncAt
          ? ` daqui a ${formatRemainingPt(remainingMs)} (às ${formatHourPt(nextBankSyncAt)}).`
          : ' mais tarde.'
      }`;
    } else if (isForbidden) {
      msg = `A Pluggy não permitiu atualização automática via API (${statusLabel}${detail}). No plano gratuito (Meu Pluggy), atualize manualmente no portal meu.pluggy.ai ou aguarde o ciclo diário.`;
    } else {
      msg = `Não foi possível solicitar nova coleta nos bancos (${statusLabel || 'erro'}${detail}). Dados lidos do último registro disponível.`;
    }

    return {
      kind: isFrequency ? 'cooldown' : 'blocked',
      message: msg,
      nextBankSyncAt,
      remainingMs,
      triggeredBanks: [],
      blockedReason: `${statusLabel}${detail}`.trim() || null,
    };
  }

  if (cooldownBanks.length > 0 && remainingMs > 0 && nextBankSyncAt) {
    return {
      kind: 'cooldown',
      message: `Os bancos já foram atualizados recentemente. Nova coleta automática liberada daqui a ${formatRemainingPt(remainingMs)} (às ${formatHourPt(nextBankSyncAt)}).`,
      nextBankSyncAt,
      remainingMs,
      triggeredBanks: [],
    };
  }

  return {
    kind: 'info',
    message: 'Dados recarregados do último registro disponível na Pluggy.',
    nextBankSyncAt,
    remainingMs,
    triggeredBanks: [],
  };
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
      return NextResponse.json({
        ...payload,
        syncNotice: buildSyncNoticeFromSnapshot({ banks: [] }),
      });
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
      const nextCandidates = cached.payload.snapshot.banks
        .map((b) =>
          b.lastUpdatedAt
            ? new Date(b.lastUpdatedAt).getTime() + BANK_SYNC_INTERVAL_MS
            : NaN
        )
        .filter((ts) => Number.isFinite(ts) && ts > Date.now());
      const earliestNextMs =
        nextCandidates.length > 0 ? Math.min(...nextCandidates) : null;
      const remainingMs = earliestNextMs
        ? Math.max(0, earliestNextMs - Date.now())
        : 0;
      const nextBankSyncAt = earliestNextMs
        ? new Date(earliestNextMs).toISOString()
        : null;

      return NextResponse.json({
        ...payload,
        syncNotice: {
          kind: 'cooldown',
          message:
            remainingMs > 0 && nextBankSyncAt
              ? `Dados carregados do cache. Próxima coleta automática nos bancos daqui a ${formatRemainingPt(remainingMs)} (às ${formatHourPt(nextBankSyncAt)}).`
              : 'Dados carregados do cache recente.',
          nextBankSyncAt,
          remainingMs,
          triggeredBanks: [],
        } satisfies SyncNotice,
      });
    }

    const [snapshot, cdi] = await Promise.all([
      fetchPluggySnapshot(credentials, { triggerBankSyncIfStale: true }),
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

    return NextResponse.json({
      ...payload,
      syncNotice: buildSyncNoticeFromSnapshot(snapshot),
    });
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
