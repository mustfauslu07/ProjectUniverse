import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { PublishControls } from '@/components/dashboard/publish-controls';
import { DashboardSignOutButton } from '@/components/dashboard/sign-out-button';
import { UniverseShareTools } from '@/components/dashboard/universe-share-tools';

const experienceLabels = {
  'cosmic-timeline': 'Cosmic Timeline',
  'cinematic-story': 'Cinematic Story',
  'memory-journal': 'Memory Journal',
  'birthday-page': 'DoÄŸum GÃ¼nÃ¼',
} as const;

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

  const { data: universes, error } = await supabase
    .from('universes')
    .select('id, slug, public_slug, title, experience, locale, status, access_mode, hosting_expires_at, updated_at')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false });

  const { data: profile } = await supabase
    .from('customer_profiles')
    .select('full_name, phone')
    .eq('user_id', user.id)
    .maybeSingle();

  const publicSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');

  return (
    <main className="dashboard-shell">
      <div className="dashboard-inner">
        <div className="dashboard-topline">
          <div><div className="eyebrow">Project Universe Studio</div><h1>Evrenlerin.</h1></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Link className="dashboard-new-button" href="/account">Hesap ayarları</Link>
            {isAdmin ? <Link className="dashboard-new-button" href="/admin">Yönetim paneli</Link> : null}
            <DashboardSignOutButton />
            <Link className="dashboard-new-button" href="/studio?new=1">+ Yeni evren oluştur</Link>
          </div>
        </div>
        <p className="dashboard-note">Hoş geldin, <strong>{profile?.full_name || user.email}</strong>. Buradan hesabına kaydettiğin evrenleri açabilir, yayınlayabilir ve düzenlemeye devam edebilirsin.</p>

        {error ? (
          <section className="dashboard-panel dashboard-error">
            <h2>Taslaklar yüklenemedi.</h2>
            <p className="dashboard-note">Veritabanı tabloları veya migration'lar henüz hazır olmayabilir. Supabase SQL Editor'da 0001–0009 dosyalarını sırayla kontrol edin.</p>
            <small>{error.message}</small>
          </section>
        ) : universes && universes.length > 0 ? (
          <section className="dashboard-project-list" aria-label="Kayıtlı evrenler">
            {universes.map((universe) => {
              const expiresAt = universe.hosting_expires_at
                ? new Date(universe.hosting_expires_at).getTime()
                : null;
              const hostingExpired = expiresAt !== null && expiresAt <= Date.now();
              const hostingDaysRemaining = expiresAt === null
                ? null
                : Math.max(0, Math.ceil((expiresAt - Date.now()) / 86400000));

              return (
              <article className="dashboard-project-card" key={universe.id}>
                <div className="dashboard-project-meta">
                  <span>{experienceLabels[universe.experience]}</span>
                  <span>{universe.locale.toUpperCase()}</span>
                  {hostingExpired && universe.status !== 'archived' ? (
                    <span className="dashboard-project-status status-expired">SÜRESİ DOLDU</span>
                  ) : (
                    <span className={`dashboard-project-status status-${universe.status}`}>{universe.status === 'draft' ? 'TASLAK' : universe.status === 'published' ? 'YAYINDA' : 'ARŞİV'}</span>
                  )}
                </div>
                <h2>{universe.title}</h2>
                {universe.status === 'published' && universe.public_slug ? (
                  <p>Bağlantı: <Link href={`/u/${encodeURIComponent(universe.public_slug)}`}>/u/{universe.public_slug} ↗</Link></p>
                ) : (
                  <p>/{universe.slug}</p>
                )}
                {universe.hosting_expires_at ? (
                  <p className="dashboard-expiry-note">
                    {hostingExpired ? '\u0059ay\u0131n s\u00FCresi doldu' : '\u0059ay\u0131n biti\u015Fi'}: {new Date(universe.hosting_expires_at).toLocaleDateString(universe.locale === 'tr' ? 'tr-TR' : 'en-US', { timeZone: 'Europe/Istanbul' })}
                    {!hostingExpired && hostingDaysRemaining !== null
                      ? ` \u00B7 ${hostingDaysRemaining} g\u00FCn kald\u0131`
                      : ''}
                  </p>
                ) : null}
                <PublishControls universeId={universe.id} status={universe.status} hostingExpired={hostingExpired} />
                {universe.status === 'published' && universe.public_slug ? (
                  <UniverseShareTools
                    title={universe.title}
                    publicSlug={universe.public_slug}
                    siteUrl={publicSiteUrl}
                    accessMode={universe.access_mode}
                    locale={universe.locale}
                    senderName={profile?.full_name ?? ''}
                  />
                ) : null}
                <div className="dashboard-project-footer">
                  <small>Son düzenleme: {new Date(universe.updated_at).toLocaleDateString(universe.locale === 'tr' ? 'tr-TR' : 'en-US')}</small>
                  {universe.status === 'draft' || universe.status === 'published' ? (
                    <Link href={`/studio?universe=${encodeURIComponent(universe.id)}`}>
                      {universe.status === 'published' ? 'Yayını düzenle ↗' : 'Düzenlemeye devam et ↗'}
                    </Link>
                  ) : null}
                </div>
              </article>
              );
            })}
          </section>
        ) : (
          <section className="dashboard-panel dashboard-empty">
            <div className="dashboard-empty-mark">✦</div>
            <h2>Henüz kayıtlı bir evrenin yok.</h2>
            <p className="dashboard-note">Studio'da ilk hikâyeni oluşturup “Buluta kaydet” seçeneğini kullandığında burada görünecek.</p>
            <Link className="primary-button" href="/studio?new=1">İlk evrenini oluştur</Link>
          </section>
        )}
      </div>
    </main>
  );
}