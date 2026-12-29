import { LoginForm } from '@/components/LoginForm';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  const supabaseConfigured = isSupabaseConfigured();
  return <LoginForm supabaseConfigured={supabaseConfigured} />;
}
