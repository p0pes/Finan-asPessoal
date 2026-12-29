import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import {
  applyRememberCookieOptions,
  getSupabaseConfig,
  REMEMBER_COOKIE_NAME,
} from '@/lib/supabase/config';

export async function createSupabaseServerClient(
  rememberOverride?: boolean
): Promise<SupabaseClient> {
  const { url, anonKey } = getSupabaseConfig();
  const cookieStore = await cookies();
  const rememberMe =
    rememberOverride !== undefined
      ? rememberOverride
      : cookieStore.get(REMEMBER_COOKIE_NAME)?.value !== '0';

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            const adjusted = applyRememberCookieOptions(options, value, rememberMe);
            cookieStore.set(name, value, adjusted);
          }
        } catch {
          // Chamado a partir de um Server Component (cookies read-only);
          // o middleware cuida da renovação de sessão.
        }
      },
    },
  });
}

export async function getAuthenticatedContext(): Promise<{
  supabase: SupabaseClient;
  user: User;
} | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return { supabase, user };
}
