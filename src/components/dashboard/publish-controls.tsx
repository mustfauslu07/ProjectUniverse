'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

type PublishControlsProps = {
  universeId: string;
  status: 'draft' | 'published' | 'archived';
  hostingExpired?: boolean;
  releaseAt?: string | null;
};

type RpcName = 'publish_universe' | 'unpublish_universe' | 'schedule_universe';

export function PublishControls({ universeId, status, hostingExpired = false, releaseAt = null }: PublishControlsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const isScheduled = status === 'published' && Boolean(releaseAt && Date.parse(releaseAt) > Date.now());

  if (status === 'archived') return null;

  const run = async (name: RpcName) => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) { setMessage('Supabase bağlantısı yapılandırılmamış.'); setIsError(true); return; }
    setBusy(true); setMessage(''); setIsError(false);
    try {
      const { error } = name === 'schedule_universe'
        ? await supabase.rpc(name, { p_universe_id: universeId, p_release_at: releaseAt ? new Date(releaseAt).toISOString() : '' })
        : await supabase.rpc(name, { p_universe_id: universeId });
      if (error) throw error;
      setMessage(name === 'schedule_universe' ? 'Sürpriz zamanlandı.' : name === 'publish_universe' ? 'Evren yayında.' : 'Evren yayından kaldırıldı.');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Yayın işlemi tamamlanamadı.');
      setIsError(true);
    } finally { setBusy(false); }
  };

  const scheduleDateIsValid = releaseAt ? Date.parse(releaseAt) >= Date.now() + 5 * 60_000 : false;

  return (
    <div className="dashboard-publish">
      {status === 'draft' ? (
        <>
          {releaseAt ? (
            <button type="button" className="primary-button" disabled={busy || hostingExpired || !scheduleDateIsValid} onClick={() => void run('schedule_universe')}>
              {busy ? 'İşleniyor…' : 'Zamanlayarak yayınla'}
            </button>
          ) : (
            <button type="button" className="primary-button" disabled={busy || hostingExpired} onClick={() => void run('publish_universe')}>
              {busy ? 'İşleniyor…' : 'Yayınla'}
            </button>
          )}
          {hostingExpired ? <small>Yayın süresi dolmuş. Yeni bir süre seçmeden yayınlanamaz.</small> : releaseAt ? <small>{scheduleDateIsValid ? `Hediye ${new Date(releaseAt).toLocaleString('tr-TR')} tarihinde açılacak.` : 'Zamanlama en az 5 dakika sonrasına yapılmalı.'}</small> : <small>Yayınlanan sürüm, buluta en son kaydedilen taslaktır.</small>}
        </>
      ) : (
        <>
          {isScheduled ? <span className="pu-scheduled-pill">Zamanlandı · {new Date(releaseAt!).toLocaleString('tr-TR')}</span> : null}
          {isScheduled && scheduleDateIsValid ? <button type="button" className="secondary-button" disabled={busy} onClick={() => void run('schedule_universe')}>Zamanı güncelle</button> : null}
          <button type="button" className="secondary-button" disabled={busy} onClick={() => void run('unpublish_universe')}>
            {busy ? 'İşleniyor…' : isScheduled ? 'Zamanlamayı iptal et' : 'Yayından kaldır'}
          </button>
        </>
      )}
      {message ? <p className={isError ? 'dashboard-note dashboard-error-text' : 'dashboard-note'} role="status">{message}</p> : null}
    </div>
  );
}
