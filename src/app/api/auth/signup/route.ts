import { NextRequest, NextResponse } from 'next/server';
import { saveProfileSettings } from '@/lib/db';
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
      name?: string;
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    const name = body.name?.trim() ?? '';
    const email = body.email?.trim().toLowerCase() ?? '';
    const password = body.password ?? '';
    const rememberMe = body.rememberMe !== false;

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Informe nome, e-mail válido e senha com pelo menos 6 caracteres.' },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient(rememberMe);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
      },
    });

    if (error) {
      const msg = error.message.toLowerCase().includes('already registered')
        ? 'Este e-mail já está cadastrado. Tente entrar na aba "Entrar".'
        : error.message;
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const needsEmailConfirmation = !data.session;

    if (data.user && data.session) {
      await saveProfileSettings(
        supabase,
        data.user.id,
        { userName: name.slice(0, 40) },
        name
      ).catch(() => {
        // Caso o schema ainda não tenha sido criado, o usuário ainda consegue entrar e verá a orientação
      });
    }

    const response = NextResponse.json({
      ok: true,
      needsEmailConfirmation,
    });

    if (data.session) {
      response.cookies.set(REMEMBER_COOKIE_NAME, rememberMe ? '1' : '0', {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        ...(rememberMe ? { maxAge: PERSISTENT_COOKIE_MAX_AGE } : {}),
      });
    }

    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro inesperado ao criar conta.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
