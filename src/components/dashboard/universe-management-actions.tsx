'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

type Props = { universeId: string; status: 'draft' | 'published' | 'archived'; linkExpiresAt: string | null };

export function UniverseManagementActions({ universeId, status, linkExpiresAt }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [expiry, setExpiry] = useState(() => {
    if (!linkExpiresAt) return '';
    const date = new Date(linkExpiresAt);
    if (Number.isNaN(date.getTime())) return '';
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  const rpc = async (name: 'archive_universe' | 'restore_archived_universe' | 'rotate_universe_public_link' | 'set_universe_link_expiry', args: Record<string, string | null>) => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) { setNotice('Supabase bağlantısı bulunamadı.'); return; }
    setBusy(true); setNotice('');
    try {
      let result: { data: unknown; error: { message: string } | null } = { data: null, error: null };
      switch (name) {
        case 'archive_universe':
          result = await supabase.rpc('archive_universe', { p_universe_id: args.p_universe_id! });
          break;
        case 'restore_archived_universe':
          result = await supabase.rpc('restore_archived_universe', { p_universe_id: args.p_universe_id! });
          break;
        case 'rotate_universe_public_link':
          result = await supabase.rpc('rotate_universe_public_link', { p_universe_id: args.p_universe_id! });
          break;
        case 'set_universe_link_expiry':
          result = await supabase.rpc('set_universe_link_expiry', { p_universe_id: args.p_universe_id!, p_expires_at: args.p_expires_at });
          break;
      }
      const { data, error } = result;
      if (error) throw new Error(error.message);
      if (name === 'rotate_universe_public_link' && typeof data === 'string') {
        setNotice(`Yeni bağlantı hazır: /u/${data}. Eski bağlantı artık çalışmıyor.`);
      } else if (name === 'set_universe_link_expiry') {
        setNotice('Bağlantı süresi güncellendi.');
      } else if (name === 'archive_universe') {
        setNotice('Evren arşive taşındı.');
      } else {
        setNotice('Evren taslaklara geri yüklendi.');
      }
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'İşlem tamamlanamadı.');
    } finally { setBusy(false); }
  };

  const duplicate = async () => {
    setBusy(true); setNotice('');
    try {
      const response = await fetch(`/api/universes/${encodeURIComponent(universeId)}/duplicate`, { method: 'POST', cache: 'no-store' });
      const payload = await response.json().catch(() => ({})) as { id?: string; error?: string };
      if (!response.ok || !payload.id) throw new Error(payload.error || 'Evren kopyalanamadı.');
      router.push(`/studio?universe=${encodeURIComponent(payload.id)}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Kopyalama başarısız.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="pu-dashboard-actions">
      <div className="pu-dashboard-action-row">
        <button type="button" disabled={busy} onClick={() => void duplicate()}>Evreni kopyala</button>
        {status === 'archived' ? (
          <button type="button" disabled={busy} onClick={() => void rpc('restore_archived_universe', { p_universe_id: universeId })}>Arşivden çıkar</button>
        ) : (
          <button type="button" disabled={busy} onClick={() => {
            if (window.confirm('Bu evren arşive taşınsın mı? Yayındaysa bağlantı hemen kapanır.')) void rpc('archive_universe', { p_universe_id: universeId });
          }}>Arşivle</button>
        )}
        {status === 'published' ? (
          <button type="button" className="pu-dashboard-danger-action" disabled={busy} onClick={() => {
            if (window.confirm('Eski hediye bağlantısı iptal edilip yeni bir bağlantı üretilecek. Eski QR kodlar artık açılmayacak. Devam edilsin mi?')) void rpc('rotate_universe_public_link', { p_universe_id: universeId });
          }}>Paylaşım bağlantısını yenile</button>
        ) : null}
      </div>
      {status === 'published' ? (
        <div className="pu-dashboard-expiry-control">
          <label>Bağlantı bitişi <input type="datetime-local" value={expiry} onChange={(event) => setExpiry(event.target.value)} /></label>
          <button type="button" disabled={busy} onClick={() => {
            const iso = expiry ? new Date(expiry).toISOString() : null;
            if (expiry && (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= Date.now())) { setNotice('Bitiş tarihi gelecekte olmalı.'); return; }
            void rpc('set_universe_link_expiry', { p_universe_id: universeId, p_expires_at: iso });
          }}>Süreyi kaydet</button>
          <button type="button" disabled={busy || !linkExpiresAt} onClick={() => { setExpiry(''); void rpc('set_universe_link_expiry', { p_universe_id: universeId, p_expires_at: null }); }}>Süreyi kaldır</button>
        </div>
      ) : null}
      {notice ? <p className="pu-dashboard-action-notice" role="status">{notice}</p> : null}
    </div>
  );
}
