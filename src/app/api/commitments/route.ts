import { NextRequest, NextResponse } from 'next/server';
import {
  createUserCommitment,
  deleteUserCommitment,
  listUserCommitments,
  toggleCommitmentPaidMonth,
  updateUserCommitment,
  type UpsertCommitmentInput,
} from '@/lib/db';
import { getAuthenticatedContext } from '@/lib/supabase/server';

export async function GET() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const items = await listUserCommitments(auth.supabase, auth.user.id);
    return NextResponse.json({ items });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao listar compromissos.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as UpsertCommitmentInput;
    const created = await createUserCommitment(auth.supabase, auth.user.id, body);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao criar compromisso.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      action?: 'togglePaid' | 'update';
      monthKey?: string;
      paid?: boolean;
      data?: UpsertCommitmentInput;
    };

    const id = body.id?.trim();
    if (!id) {
      return NextResponse.json(
        { error: 'ID do compromisso é obrigatório.' },
        { status: 400 }
      );
    }

    if (body.action === 'togglePaid') {
      if (!body.monthKey) {
        return NextResponse.json(
          { error: 'Informe o mês (AAAA-MM) para marcar pagamento.' },
          { status: 400 }
        );
      }
      const updated = await toggleCommitmentPaidMonth(
        auth.supabase,
        auth.user.id,
        id,
        body.monthKey,
        body.paid
      );
      return NextResponse.json(updated);
    }

    if (!body.data) {
      return NextResponse.json(
        { error: 'Dados de atualização não informados.' },
        { status: 400 }
      );
    }

    const updated = await updateUserCommitment(
      auth.supabase,
      auth.user.id,
      id,
      body.data
    );
    return NextResponse.json(updated);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao atualizar compromisso.';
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
        { error: 'Informe o ID do compromisso a excluir.' },
        { status: 400 }
      );
    }

    await deleteUserCommitment(auth.supabase, auth.user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao excluir compromisso.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
