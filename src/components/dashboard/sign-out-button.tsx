'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

export function DashboardSignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage('Supabase bağlantısı yapılandırılmamış.');
      return;
    }

    setBusy(true);
    setMessage('');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setMessage(error.message);
        return;
      }

      router.replace('/auth');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Çıkış yapılamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 5, justifyItems: 'start' }}>
      <button
        type="button"
        className="dashboard-new-button"
        onClick={() => void handleSignOut()}
        disabled={busy}
      >
        {busy ? 'Çıkış yapılıyor…' : 'Çıkış yap'}
      </button>
      {message ? <small role="status" style={{ color: '#e8baba' }}>{message}</small> : null}
    </div>
  );
}