'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';

const REMEMBERED_EMAIL_KEY = 'financas_remembered_email';
const REMEMBER_PREF_KEY = 'financas_remember_pref';

interface LoginFormProps {
  supabaseConfigured: boolean;
}

export function LoginForm({ supabaseConfigured }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedPref = window.localStorage.getItem(REMEMBER_PREF_KEY);
      if (savedPref === '0') {
        setRememberMe(false);
      } else {
        setRememberMe(true);
        const savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
        if (savedEmail) {
          setEmail(savedEmail);
        }
      }
    } catch {
      // Ignora caso localStorage esteja indisponível
    }
  }, []);

  function syncRememberedEmail(currentEmail: string, shouldRemember: boolean) {
    try {
      window.localStorage.setItem(REMEMBER_PREF_KEY, shouldRemember ? '1' : '0');
      if (shouldRemember && currentEmail.trim()) {
        window.localStorage.setItem(REMEMBERED_EMAIL_KEY, currentEmail.trim().toLowerCase());
      } else {
        window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch {
      // Ignora erros de storage
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setIsSubmitting(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/signup';
      const payload =
        mode === 'login'
          ? { email, password, rememberMe }
          : { name, email, password, rememberMe };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        needsEmailConfirmation?: boolean;
      };

      if (!res.ok) {
        throw new Error(json.error ?? 'Não foi possível concluir a autenticação.');
      }

      syncRememberedEmail(email, rememberMe);

      if (mode === 'signup' && json.needsEmailConfirmation) {
        setInfoMessage(
          'Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.'
        );
        setMode('login');
        setPassword('');
        return;
      }

      router.replace('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#EFE2D1] text-[#261B1A] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px]">
        {/* Brand Header */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#CFB09C] bg-[#FAF5EE] px-3.5 py-1 text-[12px] font-medium text-[#5C473C] mb-3">
            <ShieldCheck className="h-3.5 w-3.5 text-[#710002]" />
            <span>Acesso privado & dados isolados por conta</span>
          </div>
          <h1 className="font-editorial text-[36px] font-semibold tracking-tight text-[#261B1A] leading-tight">
            Finanças
          </h1>
          <p className="text-[14px] text-[#6D5F58] mt-1">
            Organizador pessoal via Open Finance
          </p>
        </div>

        {/* Supabase Setup Notice if env missing */}
        {!supabaseConfigured && (
          <div className="mb-5 rounded-[10px] border border-[#710002]/35 bg-[#FAF5EE] p-4 text-[13px] text-[#4A3E3A]">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-[#710002] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-[#710002]">
                  Supabase ainda não conectado
                </div>
                <p className="mt-1 leading-relaxed">
                  Preencha <code className="text-[12px] bg-[#EFE4D6] px-1 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
                  <code className="text-[12px] bg-[#EFE4D6] px-1 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> e{' '}
                  <code className="text-[12px] bg-[#EFE4D6] px-1 py-0.5 rounded">APP_ENCRYPTION_KEY</code> no arquivo{' '}
                  <code className="text-[12px] bg-[#EFE4D6] px-1 py-0.5 rounded">.env</code> e reinicie o servidor.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Main Editorial Card */}
        <div className="rounded-[12px] border border-[#D8CECA] bg-[#FAF5EE] shadow-sm overflow-hidden">
          {/* Tabs */}
          <div className="grid grid-cols-2 border-b border-[#E6DDD4] bg-[#F5ECE0]/70">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMessage(null);
              }}
              className={`py-3.5 text-[14px] font-medium transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#FAF5EE] text-[#710002] border-b-2 border-[#710002]'
                  : 'text-[#6D5F58] hover:text-[#261B1A]'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setInfoMessage(null);
              }}
              className={`py-3.5 text-[14px] font-medium transition cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#FAF5EE] text-[#710002] border-b-2 border-[#710002]'
                  : 'text-[#6D5F58] hover:text-[#261B1A]'
              }`}
            >
              Criar conta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
            {error && (
              <div className="rounded-lg border border-[#710002]/30 bg-[#710002]/5 px-3.5 py-2.5 text-[13px] text-[#710002] flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {infoMessage && (
              <div className="rounded-lg border border-[#CFB09C] bg-[#EFE4D6]/60 px-3.5 py-2.5 text-[13px] text-[#3A2D2B] flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#710002] shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label className="block text-[13px] font-medium text-[#4A3E3A] mb-1.5">
                  Seu nome
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-[#8A7B73] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Ex.: Pedro"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] pl-9 pr-3 py-2.5 text-[14px] text-[#261B1A] focus:outline-none focus:border-[#710002]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[13px] font-medium text-[#4A3E3A] mb-1.5">
                E-mail
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#8A7B73] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] pl-9 pr-3 py-2.5 text-[14px] text-[#261B1A] focus:outline-none focus:border-[#710002]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#4A3E3A] mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#8A7B73] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-md border border-[#D8CECA] bg-[#FDFBF7] pl-9 pr-10 py-2.5 text-[14px] text-[#261B1A] focus:outline-none focus:border-[#710002]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#8A7B73] hover:text-[#261B1A] cursor-pointer"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Opção "Lembrar de mim" */}
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRememberMe(checked);
                  if (!checked) {
                    syncRememberedEmail('', false);
                  }
                }}
                className="mt-0.5 h-4 w-4 rounded accent-[#710002] cursor-pointer"
              />
              <span className="text-[13px] leading-snug text-[#4A3E3A]">
                <strong className="font-medium text-[#261B1A]">
                  Lembrar de mim neste dispositivo
                </strong>
                <span className="block text-[11.5px] text-[#7D6E67]">
                  Mantém você conectado e lembra seu e-mail. Desmarque em computadores compartilhados.
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={isSubmitting || !supabaseConfigured}
              className="w-full rounded-md bg-[#710002] hover:bg-[#590002] disabled:opacity-55 text-[#FAF5EE] font-medium py-2.5 text-[14.5px] transition cursor-pointer"
            >
              {isSubmitting
                ? mode === 'login'
                  ? 'Entrando...'
                  : 'Criando conta...'
                : mode === 'login'
                  ? 'Entrar no painel'
                  : 'Criar minha conta'}
            </button>
          </form>
        </div>

        <p className="text-center text-[12px] text-[#7D6E67] mt-5 leading-relaxed">
          Cada usuário possui suas próprias contas bancárias, cofrinhos e chaves da Pluggy
          armazenadas de forma criptografada.
        </p>
      </div>
    </div>
  );
}
