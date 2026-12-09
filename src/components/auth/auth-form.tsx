'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
function getSafeNextPath(value: string | null): string {
  if (!value) return '/dashboard';

  try {
    const target = new URL(value, window.location.origin);

    if (target.origin !== window.location.origin) {
      return '/dashboard';
    }

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/dashboard';
  }
}

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setBusy(true);
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage('Supabase henüz bağlanmadı. Önce .env.local dosyasını doldurup SQL migration dosyasını uygulayın.');
      setBusy(false);
      return;
    }

    const result = mode === 'register'
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    setBusy(false);
    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    if (mode === 'register' && !result.data.session) {
      setMessage('Hesap oluşturuldu. Giriş yapmadan önce e-posta adresinize gönderilen doğrulama bağlantısını açın.');
      return;
    }

    const next = searchParams.get('next');
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
    router.push(safeNext);
    router.refresh();
  };

  const handleGoogle = async () => {
    setMessage('');
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage('Google girişi için önce Supabase ve Google OAuth ayarları yapılmalı.');
      return;
    }
    const next = searchParams.get('next');
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}` },
    });
    if (error) setMessage(error.message);
  };

  return (
    <main className="auth-wrap">
      <section className="auth-card">
        <div className="eyebrow">Project Universe Studio</div>
        <h1>{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
        <p>{mode === 'register' ? 'Hikâyeni oluşturmaya başlamak için hesabını aç.' : 'Evrenlerine devam etmek için giriş yap.'}</p>
        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="email">E-posta</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="auth-field">
            <label htmlFor="password">Şifre</label>
            <input id="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
          </div>
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Lütfen bekleyin…' : mode === 'register' ? 'Hesap oluştur' : 'Giriş yap'}</button>
        </form>
        <button className="google-button" type="button" onClick={handleGoogle}>Google ile devam et</button>
        {message ? <div className="auth-message" role="status">{message}</div> : null}
        <button className="auth-switch" type="button" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setMessage(''); }}>
          {mode === 'register' ? 'Zaten hesabın var mı? Giriş yap' : 'Yeni misin? Hesap oluştur'}
        </button>
        <Link href="/" className="auth-back">← Ana sayfaya dön</Link>
      </section>
    </main>
  );
}
