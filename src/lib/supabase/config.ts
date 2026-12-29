import type { CookieOptions } from '@supabase/ssr';

export const REMEMBER_COOKIE_NAME = 'financas_remember';
export const PERSISTENT_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 dias

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(
    url &&
      key &&
      url.startsWith('http') &&
      !url.includes('seu-projeto') &&
      !key.includes('sua_anon')
  );
}

export function getSupabaseConfig(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    throw new Error(
      'Supabase não configurado. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.'
    );
  }

  return { url, anonKey };
}

/**
 * Ajusta as opções de cookie da sessão do Supabase de acordo com a opção
 * "Lembrar de mim":
 * - rememberMe = true  -> cookie persistente (30 dias)
 * - rememberMe = false -> cookie de sessão (expira ao fechar o navegador)
 */
export function applyRememberCookieOptions(
  options: CookieOptions | undefined,
  value: string,
  rememberMe: boolean
): CookieOptions {
  const next: CookieOptions = { ...(options ?? {}) };
  const isDeleting = value === '' || next.maxAge === 0;

  if (isDeleting) {
    return next;
  }

  if (!rememberMe) {
    delete next.maxAge;
    delete next.expires;
    return next;
  }

  if (next.maxAge === undefined && next.expires === undefined) {
    next.maxAge = PERSISTENT_COOKIE_MAX_AGE;
  }
  return next;
}
