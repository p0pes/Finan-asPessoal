import { NextRequest, NextResponse } from 'next/server';
import {
  getUserPluggyCredentialsStatus,
  saveUserPluggyCredentials,
  type SavePluggyCredentialsInput,
} from '@/lib/db';
import { getAuthenticatedContext } from '@/lib/supabase/server';

export async function GET() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const status = await getUserPluggyCredentialsStatus(auth.supabase, auth.user.id);
    return NextResponse.json(status);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao consultar credenciais da Pluggy.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as SavePluggyCredentialsInput;
    const status = await saveUserPluggyCredentials(
      auth.supabase,
      auth.user.id,
      body
    );
    return NextResponse.json(status);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao salvar credenciais da Pluggy.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
