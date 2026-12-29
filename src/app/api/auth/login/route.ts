import { NextRequest, NextResponse } from 'next/server';
import {
  isSupabaseConfigured,
  PERSISTENT_COOKIE_MAX_AGE,
  REMEMBER_COOKIE_NAME,
} from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            'Supabase ainda não configurado. Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.',
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    const email = body.email?.trim().toLowerCase() ?? '';
    const password = body.password ?? '';
    const rememberMe = body.rememberMe !== false;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Informe e-mail e senha para entrar.' },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient(rememberMe);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      const msg =
        error?.message === 'Invalid login credentials'
          ? 'E-mail ou senha incorretos.'
          : error?.message === 'Email not confirmed'
            ? 'Confirme seu e-mail antes de entrar (ou desative a confirmação de e-mail no Supabase).'
            : error?.message ?? 'Não foi possível fazer login.';
      return NextResponse.json({ error: msg }, { status: 401 });
    }

    const response = NextResponse.json({
      ok: true,
      user: {
        id: data.user.id,
        email: data.user.email ?? email,
      },
    });

    response.cookies.set(REMEMBER_COOKIE_NAME, rememberMe ? '1' : '0', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      ...(rememberMe ? { maxAge: PERSISTENT_COOKIE_MAX_AGE } : {}),
    });

    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro inesperado ao entrar.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
