import { NextRequest, NextResponse } from 'next/server';
import {
  createUserDollarPurchase,
  deleteUserDollarPurchase,
  listUserDollarPurchases,
} from '@/lib/db';
import { getAuthenticatedContext } from '@/lib/supabase/server';

export async function GET() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const items = await listUserDollarPurchases(auth.supabase, auth.user.id);
    return NextResponse.json({ items });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao listar compras de dólar.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      purchasedAt?: string;
      platform: string;
      usdAmount: number;
      brlTotal?: number;
      effectiveRate?: number;
      notes?: string | null;
    };
    const created = await createUserDollarPurchase(
      auth.supabase,
      auth.user.id,
      body
    );
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao registrar compra de dólar.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    let id = req.nextUrl.searchParams.get('id')?.trim() ?? '';
    if (!id) {
      const body = (await req.json().catch(() => ({}))) as { id?: string };
      id = body.id?.trim() ?? '';
    }

    if (!id) {
      return NextResponse.json(
        { error: 'Informe o ID da compra a excluir.' },
        { status: 400 }
      );
    }

    await deleteUserDollarPurchase(auth.supabase, auth.user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao excluir compra de dólar.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
