import { NextResponse } from 'next/server';
import { isSupabaseConfigured, REMEMBER_COOKIE_NAME } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    }
  } catch {
    // Segue limpando o cookie local mesmo se o signOut remoto falhar
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(REMEMBER_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
