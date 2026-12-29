import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { DashboardSignOutButton } from '@/components/dashboard/sign-out-button';
import { DashboardUniverseList } from '@/components/dashboard/dashboard-universe-list';

export const metadata = { title: 'Evrenlerim', robots: { index: false, follow: false } };

type UniverseRow = {
  id: string; slug: string; public_slug: string | null; title: string;
  experience: 'cosmic-timeline' | 'cinematic-story' | 'memory-journal' | 'birthday-page';
  locale: 'tr' | 'en'; status: 'draft' | 'published' | 'archived';
  access_mode: 'unlisted' | 'password'; hosting_expires_at: string | null;
  release_at: string | null; link_expires_at: string | null; updated_at: string;
  last_visited_at: string | null;
};

export default async function DashboardPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return (
      <main className="dashboard-shell"><div className="dashboard-inner">
        <div className="eyebrow">Project Universe Studio</div><h1>Hesabın hazırlanıyor.</h1>
        <p className="dashboard-note">Bulut taslaklarını kullanmak için önce Supabase bağlantısını yapılandırın ve veritabanı migration dosyalarını sırayla uygulayın.</p>
        <div className="hero-actions"><Link className="primary-button" href="/studio">Universe Studio'yu dene</Link><Link className="secondary-button" href="/auth">Giriş sayfası</Link></div>
      </div></main>
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth?next=%2Fdashboard');

  const adminUserIds = (process.env.ADMIN_USER_IDS ?? '').split(',').map((value) => value.trim()).filter(Boolean);
  const isAdmin = adminUserIds.includes(user.id);
  let featureWarning = '';

  const expanded = await supabase.from('universes')
    .select('id, slug, public_slug, title, experience, locale, status, access_mode, hosting_expires_at, release_at, link_expires_at, updated_at')
    .eq('owner_id', user.id).order('updated_at', { ascending: false });

  let universes: UniverseRow[] = [];
  let universeError = expanded.error;
  if (!expanded.error) {
    universes = (expanded.data ?? []).map((row) => ({ ...row, last_visited_at: null })) as UniverseRow[];
  } else {
    // Keep the dashboard useful on installations that have not applied V2.1 migration yet.
    const fallback = await supabase.from('universes')
      .select('id, slug, public_slug, title, experience, locale, status, access_mode, hosting_expires_at, updated_at')
      .eq('owner_id', user.id).order('updated_at', { ascending: false });
    universeError = fallback.error;
    if (!fallback.error) {
      universes = (fallback.data ?? []).map((row) => ({ ...row, release_at: null, link_expires_at: null, last_visited_at: null })) as UniverseRow[];
      featureWarning = 'Zamanlanmış hediyeler, arşiv ve alıcı yanıtları için Supabase migration 0017 henüz uygulanmamış.';
    }
  }

  if (universes.length) {
    const { data: visitRows, error: visitError } = await supabase.from('universe_visits')
      .select('universe_id, visited_at')
      .eq('owner_id', user.id)
      .order('visited_at', { ascending: false })
      .limit(1000);
    if (!visitError) {
      const latestVisitByUniverse = new Map<string, string>();
      for (const visit of visitRows ?? []) {
        if (!latestVisitByUniverse.has(visit.universe_id)) latestVisitByUniverse.set(visit.universe_id, visit.visited_at);
      }
      universes = universes.map((item) => ({ ...item, last_visited_at: latestVisitByUniverse.get(item.id) ?? null }));
    }
  }

  const { data: profile } = await supabase.from('customer_profiles').select('full_name, phone').eq('user_id', user.id).maybeSingle();
  const publicSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
  let replies: Array<{ id: string; universe_id: string; sender_name: string; message: string; media_asset_id: string | null; media_kind: 'photo' | 'audio' | null; created_at: string; universe_title: string; public_slug: string | null }> = [];

  if (!featureWarning && universes.length) {
    const { data: replyRows, error: replyError } = await supabase.from('universe_replies')
      .select('id, universe_id, sender_name, message, media_asset_id, media_kind, created_at')
      .eq('owner_id', user.id).order('created_at', { ascending: false }).limit(30);
    if (replyError) featureWarning = 'Alıcı yanıtları yüklenemedi. Migration 0017 ve yanıt tablosu RLS ayarlarını kontrol edin.';
    else {
      const universeById = new Map(universes.map((row) => [row.id, row]));
      replies = (replyRows ?? []).map((reply) => ({
        ...reply,
        universe_title: universeById.get(reply.universe_id)?.title ?? 'Evren',
        public_slug: universeById.get(reply.universe_id)?.public_slug ?? null,
      })) as typeof replies;
    }
  }

  return (
    <main className="dashboard-shell">
      <div className="dashboard-inner">
        <div className="dashboard-topline">
          <div><div className="eyebrow">Project Universe Studio</div><h1>Evrenlerin.</h1></div>
          <div className="pu-dashboard-header-actions">
            <Link className="dashboard-new-button" href="/account">Hesap ayarları</Link>
            {isAdmin ? <Link className="dashboard-new-button" href="/admin">Yönetim paneli</Link> : null}
            <DashboardSignOutButton />
            <Link className="dashboard-new-button" href="/studio?new=1">+ Yeni evren oluştur</Link>
          </div>
        </div>
        <p className="dashboard-note">Hoş geldin, <strong>{profile?.full_name || user.email}</strong>. Taslaklarını, yayınlarını, zamanlanmış sürprizlerini ve arşivini buradan yönetebilirsin.</p>
        {featureWarning ? <p className="pu-dashboard-migration-note" role="status">{featureWarning} <span>SQL dosyası: <code>0017_gift_delivery_replies_and_revisions.sql</code></span></p> : null}
        {universeError ? (
          <section className="dashboard-panel dashboard-error"><h2>Evrenlerin yüklenemedi.</h2><p className="dashboard-note">Veritabanı tablolarını, RLS izinlerini ve migration sırasını kontrol edin.</p><small>{universeError.message}</small></section>
        ) : (
          <DashboardUniverseList universes={universes} replies={replies} siteUrl={publicSiteUrl} senderName={profile?.full_name ?? ''} />
        )}
      </div>
    </main>
  );
}
