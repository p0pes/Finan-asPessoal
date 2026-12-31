import { redirect } from 'next/navigation';
import { DashboardApp } from '@/components/DashboardApp';
import { fetchCdiRate } from '@/lib/bcb-cdi';
import {
  getCachedRawSync,
  getProfileSettings,
  getUserDollarPreferences,
  getUserPluggyCredentials,
  getUserPluggyCredentialsStatus,
  listUserCommitments,
  listUserDollarPurchases,
  saveCachedRawSync,
} from '@/lib/db';
import { fetchDollarQuotePayload } from '@/lib/dollar';
import { buildDashboardPayload } from '@/lib/finance-engine';
import { fetchPluggySnapshot, type RawPluggySnapshot } from '@/lib/pluggy';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getAuthenticatedContext } from '@/lib/supabase/server';
import type {
  CdiRateInfo,
  DashboardPayload,
  DollarPurchaseEntry,
  DollarQuotePayload,
  DollarUserPreferences,
  PluggyCredentialsStatus,
} from '@/types/finance';

export const dynamic = 'force-dynamic';

interface CachedBundle {
  snapshot: RawPluggySnapshot;
  cdi: CdiRateInfo;
}

function deriveFallbackName(email?: string | null, fullName?: unknown): string {
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim();
  if (email) return email.split('@')[0];
  return 'Usuário';
}

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    redirect('/login');
  }

  const auth = await getAuthenticatedContext();
  if (!auth) {
    redirect('/login');
  }

  const { supabase, user } = auth;
  const fallbackName = deriveFallbackName(user.email, user.user_metadata?.full_name);

  let initialData: DashboardPayload | null = null;
  let initialError: string | null = null;
  let pluggyStatus: PluggyCredentialsStatus = {
    configured: false,
    clientIdMasked: null,
    hasClientSecret: false,
    banks: {
      bradesco: null,
      mercadopago: null,
      nubank: null,
    },
  };
  let initialDollarQuote: DollarQuotePayload | null = null;
  let initialDollarPreferences: DollarUserPreferences | null = null;
  let initialDollarPurchases: DollarPurchaseEntry[] = [];

  try {
    const [
      settings,
      credentials,
      status,
      cached,
      commitments,
      dollarQuote,
      dollarPrefs,
      dollarPurchases,
    ] = await Promise.all([
      getProfileSettings(supabase, user.id, fallbackName),
      getUserPluggyCredentials(supabase, user.id),
      getUserPluggyCredentialsStatus(supabase, user.id),
      getCachedRawSync<CachedBundle>(supabase, user.id),
      listUserCommitments(supabase, user.id),
      fetchDollarQuotePayload('1M').catch(() => null),
      getUserDollarPreferences(supabase, user.id).catch(() => null),
      listUserDollarPurchases(supabase, user.id).catch(() => []),
    ]);

    pluggyStatus = status;
    initialDollarQuote = dollarQuote;
    initialDollarPreferences = dollarPrefs;
    initialDollarPurchases = dollarPurchases;

    if (!credentials) {
      const cdi = await fetchCdiRate();
      initialData = buildDashboardPayload({
        snapshot: { banks: [] },
        cdi,
        settings,
        commitments,
        syncedAt: new Date().toISOString(),
        fromCache: false,
      });
    } else if (
      cached &&
      Date.now() - new Date(cached.syncedAt).getTime() < 15 * 60 * 1000
    ) {
      initialData = buildDashboardPayload({
        snapshot: cached.payload.snapshot,
        cdi: cached.payload.cdi,
        settings,
        commitments,
        syncedAt: cached.syncedAt,
        fromCache: true,
      });
    } else {
      const [snapshot, cdi] = await Promise.all([
        fetchPluggySnapshot(credentials),
        fetchCdiRate(),
      ]);
      const syncedAt = new Date().toISOString();
      await saveCachedRawSync<CachedBundle>(supabase, user.id, syncedAt, {
        snapshot,
        cdi,
      });
      initialData = buildDashboardPayload({
        snapshot,
        cdi,
        settings,
        commitments,
        syncedAt,
        fromCache: false,
      });
    }
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : 'Não foi possível carregar os dados iniciais.';
  }

  return (
    <DashboardApp
      initialData={initialData}
      initialError={initialError}
      accountInfo={{
        id: user.id,
        email: user.email ?? '',
      }}
      initialPluggyStatus={pluggyStatus}
      initialDollarQuote={initialDollarQuote}
      initialDollarPreferences={initialDollarPreferences}
      initialDollarPurchases={initialDollarPurchases}
    />
  );
}
