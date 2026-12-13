'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

type AccountProfileFormProps = {
  userId: string;
  initialFullName: string;
  initialPhone: string;
};

export function AccountProfileForm({ userId, initialFullName, initialPhone }: AccountProfileFormProps) {
  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    setIsError(false);

    const normalizedName = fullName.trim();
    const normalizedPhone = phone.trim();
    if (normalizedName.length < 2 || normalizedName.length > 80) {
      setMessage('Ad soyad 2 ile 80 karakter arasında olmalı.');
      setIsError(true);
      return;
    }
    if (normalizedPhone && !/^\+?[0-9 ()-]{7,24}$/.test(normalizedPhone)) {
      setMessage('Telefon numarasını ülke koduyla veya rakamlarla kontrol edin.');
      setIsError(true);
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage('Supabase bağlantısı yapılandırılmamış.');
      setIsError(true);
      return;
    }

    setBusy(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user || authData.user.id !== userId) {
        throw new Error('Oturum doğrulanamadı. Lütfen yeniden giriş yapın.');
      }

      const { error } = await supabase
        .from('customer_profiles')
        .update({ full_name: normalizedName, phone: normalizedPhone })
        .eq('user_id', userId);
      if (error) throw error;

      setFullName(normalizedName);
      setPhone(normalizedPhone);
      setMessage('Profil bilgilerin kaydedildi.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Profil kaydedilemedi.');
      setIsError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="account-profile-form" onSubmit={save}>
      <div className="account-section-heading">
        <span>PROFİL BİLGİLERİ</span>
        <h2>Kendini tanıt.</h2>
        <p>Bu bilgiler hesabında saklanır. Hediye kartında yalnızca adın gösterilir.</p>
      </div>
      <label className="account-field">
        <span>Ad soyad</span>
        <input value={fullName} maxLength={80} autoComplete="name" required onChange={(event) => setFullName(event.target.value)} placeholder="Adın ve soyadın" />
      </label>
      <label className="account-field">
        <span>Telefon numarası <small>(isteğe bağlı)</small></span>
        <input value={phone} maxLength={24} autoComplete="tel" inputMode="tel" onChange={(event) => setPhone(event.target.value)} placeholder="+90 5XX XXX XX XX" />
        <small>Telefon numaran ziyaretçilere gösterilmez.</small>
      </label>
      <button className="primary-button account-save-button" type="submit" disabled={busy}>
        {busy ? 'Kaydediliyor…' : 'Profil bilgilerini kaydet'}
      </button>
      {message ? <p className={`account-profile-message${isError ? ' is-error' : ''}`} role="status">{message}</p> : null}
    </form>
  );
}