'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

type PublishControlsProps = {
  universeId: string;
  status: 'draft' | 'published' | 'archived';
};

type RpcName = 'publish_universe' | 'unpublish_universe';

export function PublishControls({ universeId, status }: PublishControlsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  if (status === 'archived') return null;

  const run = async (name: RpcName) => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage('Supabase bağlantısı yapılandırılmamış.');
      setIsError(true);
      return;
    }

    setBusy(true);
    setMessage('');
    setIsError(false);
    const { error } = await supabase.rpc(name, { p_universe_id: universeId });
    setBusy(false);

    if (error) {
      setMessage(error.message);
      setIsError(true);
      return;
    }

    setMessage(name === 'publish_universe' ? 'Evren yayında.' : 'Evren yayından kaldırıldı.');
    router.refresh();
  };

  return (
    <div className="dashboard-publish">
      {status === 'draft' ? (
        <>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void run('publish_universe')}>
            {busy ? 'İşleniyor…' : 'Yayınla'}
          </button>
          <small>Yayınlanan sürüm, buluta en son kaydedilen taslaktır.</small>
        </>
      ) : (
        <button type="button" className="secondary-button" disabled={busy} onClick={() => void run('unpublish_universe')}>
          {busy ? 'İşleniyor…' : 'Yayından kaldır'}
        </button>
      )}
      {message ? <p className={isError ? 'dashboard-note dashboard-error-text' : 'dashboard-note'} role="status">{message}</p> : null}
    </div>
  );
}
