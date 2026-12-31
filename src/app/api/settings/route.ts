import { NextRequest, NextResponse } from 'next/server';
import { getProfileSettings, saveProfileSettings } from '@/lib/db';
import { getAuthenticatedContext } from '@/lib/supabase/server';
import type {
  AppProfileSettings,
  CofrinhoVault,
  VaultInstitutionKey,
} from '@/types/finance';

const BANK_LABELS: Record<VaultInstitutionKey, string> = {
  bradesco: 'Bradesco',
  nubank: 'Nubank',
  mercadopago: 'Mercado Pago',
  outro: 'Outro',
};

function sanitizeVault(raw: Partial<CofrinhoVault>, index: number): CofrinhoVault {
  const validBanks: VaultInstitutionKey[] = ['bradesco', 'nubank', 'mercadopago', 'outro'];
  const bank: VaultInstitutionKey =
    raw.bank && validBanks.includes(raw.bank) ? raw.bank : 'bradesco';

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 60)
        : `cofrinho-${Date.now()}-${index}`,
    name:
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim().slice(0, 60)
        : 'Novo Cofrinho',
    bank,
    bankLabel:
      typeof raw.bankLabel === 'string' && raw.bankLabel.trim()
        ? raw.bankLabel.trim().slice(0, 40)
        : BANK_LABELS[bank],
    baseBalance:
      typeof raw.baseBalance === 'number' &&
      Number.isFinite(raw.baseBalance) &&
      raw.baseBalance >= 0
        ? raw.baseBalance
        : 0,
    baseDate:
      typeof raw.baseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.baseDate)
        ? raw.baseDate
        : new Date().toISOString().slice(0, 10),
    targetAmount:
      typeof raw.targetAmount === 'number' &&
      Number.isFinite(raw.targetAmount) &&
      raw.targetAmount >= 0
        ? raw.targetAmount
        : 0,
    targetDate:
      typeof raw.targetDate === 'string' && /^\d{4}-\d{2}$/.test(raw.targetDate)
        ? raw.targetDate
        : '2027-12',
    cdiPercentage:
      typeof raw.cdiPercentage === 'number' &&
      Number.isFinite(raw.cdiPercentage) &&
      raw.cdiPercentage >= 0
        ? raw.cdiPercentage
        : 100,
    monthlyContributionPlan:
      typeof raw.monthlyContributionPlan === 'number' &&
      Number.isFinite(raw.monthlyContributionPlan) &&
      raw.monthlyContributionPlan >= 0
        ? raw.monthlyContributionPlan
        : 0,
    autoLinkBradescoCdb: Boolean(raw.autoLinkBradescoCdb && bank === 'bradesco'),
  };
}

function deriveFallbackName(email?: string | null, fullName?: unknown): string {
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim();
  if (email) return email.split('@')[0];
  return 'Usuário';
}

export async function GET() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const fallbackName = deriveFallbackName(
    auth.user.email,
    auth.user.user_metadata?.full_name
  );
  const settings = await getProfileSettings(auth.supabase, auth.user.id, fallbackName);
  return NextResponse.json(settings);
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<AppProfileSettings>;
    const sanitized: Partial<AppProfileSettings> = {};

    if (typeof body.userName === 'string' && body.userName.trim()) {
      sanitized.userName = body.userName.trim().slice(0, 40);
    }
    if (
      typeof body.monthlyIncome === 'number' &&
      Number.isFinite(body.monthlyIncome) &&
      body.monthlyIncome >= 0
    ) {
      sanitized.monthlyIncome = body.monthlyIncome;
    }
    if (Array.isArray(body.vaults)) {
      sanitized.vaults = body.vaults.map((v, idx) => sanitizeVault(v, idx));
    }
    if (typeof body.onboardingCompleted === 'boolean') {
      sanitized.onboardingCompleted = body.onboardingCompleted;
    }

    const fallbackName = deriveFallbackName(
      auth.user.email,
      auth.user.user_metadata?.full_name
    );
    const updated = await saveProfileSettings(
      auth.supabase,
      auth.user.id,
      sanitized,
      fallbackName
    );
    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao salvar configurações.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
