'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PublishControls } from '@/components/dashboard/publish-controls';
import { UniverseShareTools } from '@/components/dashboard/universe-share-tools';
import { UniverseManagementActions } from '@/components/dashboard/universe-management-actions';

type UniverseRow = {
  id: string; slug: string; public_slug: string | null; title: string;
  experience: 'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page';
  locale: 'tr' | 'en'; status: 'draft' | 'published' | 'archived';
  access_mode: 'unlisted' | 'password'; hosting_expires_at: string | null;
  release_at: string | null; link_expires_at: string | null; updated_at: string;
  last_visited_at: string | null;
};
type Reply = { id: string; universe_id: string; sender_name: string; message: string; media_asset_id: string | null; media_kind: 'photo' | 'audio' | null; created_at: string; universe_title: string; public_slug: string | null };
type Props = { universes: UniverseRow[]; replies: Reply[]; siteUrl: string; senderName: string; locale?: 'tr' | 'en' };

const labels: Record<UniverseRow['experience'], string> = {
  'cosmic-timeline': 'Cosmic Timeline', 'cinematic-story': 'Cinematic Story',
  'memory-journal': 'Memory Journal', 'birthday-page': 'Doğum Günü',
};
type Tab = 'draft' | 'published' | 'scheduled' | 'archived';

export function DashboardUniverseList({ universes, replies, siteUrl, senderName }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('draft');
  const [replyBusyId, setReplyBusyId] = useState('');
  const [replyNotice, setReplyNotice] = useState('');
  const deleteReply = async (replyId: string) => {
    if (!window.confirm('Bu alıcı yanıtını kalıcı olarak silmek istiyor musun?')) return;
    setReplyBusyId(replyId); setReplyNotice('');
    try {
      const response = await fetch(`/api/universe-replies/by-id/${encodeURIComponent(replyId)}`, { method: 'DELETE', cache: 'no-store' });
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(payload.error || 'Yanıt silinemedi.');
      setReplyNotice('Yanıt silindi.'); router.refresh();
    } catch (error) { setReplyNotice(error instanceof Error ? error.message : 'Yanıt silinemedi.'); }
    finally { setReplyBusyId(''); }
  };
  const grouped = useMemo(() => ({
    draft: universes.filter((item) => item.status === 'draft'),
    scheduled: universes.filter((item) => item.status === 'published' && item.release_at && new Date(item.release_at).getTime() > Date.now()),
    published: universes.filter((item) => item.status === 'published' && (!item.release_at || new Date(item.release_at).getTime() <= Date.now())),
    archived: universes.filter((item) => item.status === 'archived'),
  }), [universes]);
  const visible = grouped[tab];

  return (
    <>
      <nav className="pu-dashboard-tabs" aria-label="Evren kategorileri">
        {([
          ['draft', 'Taslaklarım'], ['published', 'Yayındakiler'], ['scheduled', 'Zamanlananlar'], ['archived', 'Arşivim'],
        ] as Array<[Tab, string]>).map(([key, label]) => (
          <button type="button" key={key} className={tab === key ? 'is-active' : ''} onClick={() => setTab(key)}>
            <span>{label}</span><b>{grouped[key].length}</b>
          </button>
        ))}
      </nav>

      {visible.length ? (
        <section className="dashboard-project-list" aria-label="Kayıtlı evrenler">
          {visible.map((universe) => {
            const hostingExpiry = universe.hosting_expires_at ? new Date(universe.hosting_expires_at).getTime() : null;
            const hostingExpired = hostingExpiry !== null && hostingExpiry <= Date.now();
            const days = hostingExpiry === null ? null : Math.max(0, Math.ceil((hostingExpiry - Date.now()) / 86400000));
            return (
              <article className="dashboard-project-card pu-dashboard-project-card" key={universe.id}>
                <div className="dashboard-project-meta">
                  <span>{labels[universe.experience]}</span><span>{universe.locale.toUpperCase()}</span>
                  <span className={`dashboard-project-status status-${universe.status}`}>{tab === 'scheduled' ? 'ZAMANLANDI' : tab === 'published' ? 'YAYINDA' : tab === 'archived' ? 'ARŞİV' : 'TASLAK'}</span>
                </div>
                <h2>{universe.title}</h2>
                {universe.status === 'published' && universe.public_slug ? <p>Bağlantı: <Link href={`/u/${encodeURIComponent(universe.public_slug)}`}>/u/{universe.public_slug} ↗</Link></p> : <p>/{universe.slug}</p>}
                {tab === 'scheduled' && universe.release_at ? <p className="pu-scheduled-note">Açılacağı an: {new Date(universe.release_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}</p> : null}
                {universe.hosting_expires_at ? <p className="dashboard-expiry-note">{hostingExpired ? 'Yayın süresi doldu' : 'Yayın bitişi'}: {new Date(universe.hosting_expires_at).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })}{!hostingExpired && days !== null ? ` · ${days} gün kaldı` : ''}</p> : null}
                <p className="dashboard-expiry-note">Son site ziyareti: {universe.last_visited_at ? new Date(universe.last_visited_at).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' }) : 'Henüz ziyaret kaydı yok'}</p>
                <PublishControls universeId={universe.id} status={universe.status} hostingExpired={hostingExpired} releaseAt={universe.release_at} />
                {universe.status === 'published' && universe.public_slug && tab !== 'scheduled' ? <UniverseShareTools title={universe.title} publicSlug={universe.public_slug} siteUrl={siteUrl} accessMode={universe.access_mode} locale={universe.locale} senderName={senderName} /> : null}
                <UniverseManagementActions universeId={universe.id} status={universe.status} linkExpiresAt={universe.link_expires_at} />
                <div className="dashboard-project-footer">
                  <small>Son düzenleme: {new Date(universe.updated_at).toLocaleDateString('tr-TR')}</small>
                  {universe.status !== 'archived' ? <Link href={`/studio?universe=${encodeURIComponent(universe.id)}`}>Düzenle ↗</Link> : null}
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="dashboard-panel dashboard-empty"><div className="dashboard-empty-mark">✦</div><h2>{tab === 'draft' ? 'Henüz kayıtlı bir taslağın yok.' : tab === 'published' ? 'Henüz yayında bir evrenin yok.' : tab === 'scheduled' ? 'Zamanlanmış sürprizin yok.' : 'Arşivin henüz boş.'}</h2><p className="dashboard-note">{tab === 'draft' ? 'Studio’da yeni bir hikâye oluşturduğunda burada görünecek.' : 'Yeni bir evren oluşturabilir veya diğer sekmelerden kayıtlarını yönetebilirsin.'}</p><Link className="primary-button" href="/studio?new=1">Yeni evren oluştur</Link></section>
      )}

      <section className="pu-reply-inbox">
        <div className="pu-reply-inbox-heading"><span className="eyebrow">ALICIDAN GELENLER</span><h2>Hediyelerine bırakılan yanıtlar</h2><p>Fotoğraf veya sesli yanıtlar yalnızca bu hesaba görünür.</p></div>
        {replies.length ? <div className="pu-reply-inbox-list">{replies.map((reply) => (
          <article className="pu-reply-inbox-item" key={reply.id}>
            <div><span className="pu-reply-name">{reply.sender_name || 'İsimsiz ziyaretçi'}</span><strong>{reply.universe_title}</strong><time>{new Date(reply.created_at).toLocaleString('tr-TR')}</time></div>
            {reply.message ? <p>{reply.message}</p> : null}
            {reply.media_asset_id && reply.media_kind === 'photo' ? <a href={`/api/media/${reply.media_asset_id}`} target="_blank" rel="noreferrer"><img src={`/api/media/${reply.media_asset_id}`} alt="Alıcının gönderdiği fotoğraf" loading="lazy" /></a> : null}
            {reply.media_asset_id && reply.media_kind === 'audio' ? <audio controls preload="none" src={`/api/media/${reply.media_asset_id}`} /> : null}
            <div className="pu-reply-item-actions">{reply.public_slug ? <Link href={`/u/${encodeURIComponent(reply.public_slug)}`}>Hediyeyi aç ↗</Link> : null}<button type="button" disabled={Boolean(replyBusyId)} onClick={() => void deleteReply(reply.id)}>{replyBusyId === reply.id ? 'Siliniyor…' : 'Yanıtı sil'}</button></div>
          </article>
        ))}</div> : <p className="pu-dashboard-muted">Henüz bir yanıt gelmedi. Yanıt özelliğini Studio’da açabilirsin.</p>}
        {replyNotice ? <p role="status" className="pu-dashboard-action-notice">{replyNotice}</p> : null}
      </section>
    </>
  );
}
