import { NextRequest, NextResponse } from 'next/server';
import {
  getUserDollarPreferences,
  saveUserDollarPreferences,
} from '@/lib/db';
import { getAuthenticatedContext } from '@/lib/supabase/server';
import type { DollarUserPreferences } from '@/types/finance';

export async function GET() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const prefs = await getUserDollarPreferences(auth.supabase, auth.user.id);
    return NextResponse.json(prefs);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao carregar preferências de câmbio.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<DollarUserPreferences>;
    const updated = await saveUserDollarPreferences(
      auth.supabase,
      auth.user.id,
      body
    );
    return NextResponse.json(updated);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao salvar preferências de câmbio.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
