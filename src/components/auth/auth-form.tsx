'use client';

import { useEffect, useState } from 'react';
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
  const requestedMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(requestedMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(requestedMode);
    setPassword('');
    setMessage('');
  }, [requestedMode]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setBusy(true);
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage('Supabase henüz bağlanmadı. Önce .env.local dosyasını doldurup SQL migration dosyalarını uygulayın.');
      setBusy(false);
      return;
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (mode === 'forgot') {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent('/account/reset-password')}`;
        const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, { redirectTo });
        if (error) throw error;
        setMessage('Şifre yenileme bağlantısı e-posta adresine gönderildi. Gelen kutunu ve gereksiz e-postaları kontrol et.');
        setBusy(false);
        return;
      }

      const result = mode === 'register'
        ? await supabase.auth.signUp({ email: normalizedEmail, password })
        : await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (result.error) throw result.error;
      if (mode === 'register' && !result.data.session) {
        setMessage('Hesap oluşturuldu. Giriş yapmadan önce e-posta adresine gönderilen doğrulama bağlantısını aç.');
        setBusy(false);
        return;
      }

      const safeNext = getSafeNextPath(searchParams.get('next'));
      router.push(safeNext);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'İşlem tamamlanamadı. Lütfen yeniden dene.');
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setMessage('');
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage('Google girişi için önce Supabase ve Google OAuth ayarları yapılmalı.');
      return;
    }
    const safeNext = getSafeNextPath(searchParams.get('next'));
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
        <h1>{mode === 'register' ? 'Hikâyene yer aç.' : mode === 'forgot' ? 'Şifreni yenile.' : 'Yeniden hoş geldin.'}</h1>
        <p>{mode === 'register' ? 'Hikâyeni oluşturmaya başlamak için hesabını aç.' : mode === 'forgot' ? 'Hesabına bağlı e-posta adresine güvenli bir yenileme bağlantısı göndereceğiz.' : 'Evrenlerine devam etmek için giriş yap.'}</p>
        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="email">E-posta</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          {mode !== 'forgot' ? <div className="auth-field">
            <label htmlFor="password">Şifre</label>
            <input id="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
          </div> : null}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Lütfen bekleyin…' : mode === 'register' ? 'Hesap oluştur' : mode === 'forgot' ? 'Yenileme bağlantısı gönder' : 'Giriş yap'}</button>
        </form>
        {mode !== 'forgot' ? <button className="google-button" type="button" onClick={handleGoogle}>Google ile devam et</button> : null}
        {message ? <div className="auth-message" role="status">{message}</div> : null}
        {mode === 'login' ? <button className="auth-switch" type="button" onClick={() => { setMode('forgot'); setPassword(''); setMessage(''); }}>Şifreni mi unuttun?</button> : null}
        <button className="auth-switch" type="button" onClick={() => { setMode(mode === 'register' ? 'login' : mode === 'login' ? 'register' : 'login'); setPassword(''); setMessage(''); }}>
          {mode === 'register' ? 'Zaten hesabın var mı? Giriş yap' : 'Giriş veya kayıt ekranına dön'}
        </button>
        <Link href="/" className="auth-back">← Ana sayfaya dön</Link>
      </section>
    </main>
  );
}
