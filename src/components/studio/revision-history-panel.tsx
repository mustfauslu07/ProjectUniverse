'use client';

import { useEffect, useState } from 'react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

type Revision = { id: string; created_at: string };

export function RevisionHistoryPanel({ universeId }: { universeId: string }) {
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const supabase = createBrowserSupabaseClient();
      if (!supabase) { if (active) setLoading(false); return; }
      const { data, error } = await supabase.from('universe_revisions').select('id,created_at').eq('universe_id', universeId).order('created_at', { ascending: false }).limit(12);
      if (active) {
        if (error) setMessage('Sürüm geçmişi yüklenemedi. Migration 0017 uygulanmış olmalı.');
        else setRevisions((data ?? []) as Revision[]);
        setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [universeId]);

  const restore = async (revisionId: string) => {
    if (!window.confirm('Bu sürümü geri yüklemek istiyor musun? Mevcut içerik de önce yeni bir sürüm olarak saklanacak.')) return;
    setBusyId(revisionId); setMessage('');
    const supabase = createBrowserSupabaseClient();
    if (!supabase) { setMessage('Supabase bağlantısı yok.'); setBusyId(''); return; }
    const { error } = await supabase.rpc('restore_universe_revision', { p_revision_id: revisionId });
    if (error) setMessage(error.message);
    else window.location.reload();
    setBusyId('');
  };

  return (
    <section className="pu-revision-panel">
      <div><span className="eyebrow">STUDIO · VERSION HISTORY</span><h3>Önceki sürümler</h3><p>Bulut kaydında önceki içerik otomatik olarak saklanır. En fazla 20 sürüm tutulur.</p></div>
      {loading ? <small>Sürümler yükleniyor…</small> : revisions.length ? (
        <div className="pu-revision-list">{revisions.map((revision, index) => (
          <div className="pu-revision-row" key={revision.id}><div><strong>{index === 0 ? 'Önceki kayıt' : `Sürüm ${revisions.length - index}`}</strong><small>{new Date(revision.created_at).toLocaleString('tr-TR')}</small></div><button type="button" disabled={Boolean(busyId)} onClick={() => void restore(revision.id)}>{busyId === revision.id ? 'Geri yükleniyor…' : 'Geri yükle'}</button></div>
        ))}</div>
      ) : <small>Henüz önceki bir bulut sürümü bulunmuyor. Bir sonraki düzenlemede geçmiş oluşmaya başlayacak.</small>}
      {message ? <p role="status" className="pu-opening-error">{message}</p> : null}
    </section>
  );
}
