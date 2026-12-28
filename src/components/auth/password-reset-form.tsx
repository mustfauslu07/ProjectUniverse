'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

export function PasswordResetForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    if (password.length < 8) { setMessage('Şifre en az 8 karakter olmalı.'); return; }
    if (password !== confirmPassword) { setMessage('Şifreler birbiriyle eşleşmiyor.'); return; }
    const supabase = createBrowserSupabaseClient();
    if (!supabase) { setMessage('Hesap bağlantısı şu anda kullanılamıyor.'); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMessage('Şifren yenilendi. Hesap paneline yönlendiriliyorsun.');
      setPassword(''); setConfirmPassword('');
      router.replace('/dashboard');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Şifre yenilenemedi. E-posta bağlantısını yeniden iste.');
    } finally { setBusy(false); }
  };

  return (
    <main className="auth-wrap">
      <section className="auth-card">
        <div className="eyebrow">PROJECT UNIVERSE · ACCOUNT</div>
        <h1>Yeni şifreni belirle.</h1>
        <p>Hesabın için yeni ve daha önce kullanmadığın bir şifre seç.</p>
        <form onSubmit={submit}>
          <div className="auth-field"><label htmlFor="new-password">Yeni şifre</label><input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
          <div className="auth-field"><label htmlFor="confirm-password">Yeni şifre tekrar</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></div>
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Yeni şifreyi kaydet'}</button>
        </form>
        {message ? <p className="auth-message" role="status">{message}</p> : null}
        <Link href="/auth" className="auth-back">← Giriş ekranına dön</Link>
      </section>
    </main>
  );
}
