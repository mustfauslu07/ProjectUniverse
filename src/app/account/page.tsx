import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { AccountProfileForm } from '@/components/account/account-profile-form';
import { AccountDataExport } from '@/components/account/account-data-export';

export const metadata = { title: 'Hesap ayarları', robots: { index: false, follow: false } };

export default async function AccountPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth?next=%2Faccount');

  const { data: profile, error } = await supabase
    .from('customer_profiles')
    .select('full_name, phone')
    .eq('user_id', user.id)
    .maybeSingle();

  return (
    <main className="dashboard-shell">
      <div className="dashboard-inner account-page-inner">
        <div className="account-page-topline">
          <div>
            <div className="eyebrow">PROJECT UNIVERSE · ACCOUNT</div>
            <h1>Hesap ayarları.</h1>
            <p className="dashboard-note">Profil bilgilerini ve hediye kartlarında görünecek adını buradan yönetebilirsin.</p>
          </div>
          <Link className="dashboard-new-button" href="/dashboard">← Evrenlerime dön</Link>
        </div>

        {error ? (
          <section className="dashboard-panel dashboard-error account-migration-warning">
            <h2>Profil bilgileri yüklenemedi.</h2>
            <p>Supabase SQL Editor'da 0012_customer_profiles.sql migration dosyasının uygulandığını kontrol et.</p>
          </section>
        ) : (
          <div className="account-profile-grid">
            <AccountProfileForm
              userId={user.id}
              initialFullName={profile?.full_name ?? ''}
              initialPhone={profile?.phone ?? ''}
            />
            <aside className="account-info-card">
              <span>HESAP BİLGİLERİ</span>
              <h2>Güvenli hesabın.</h2>
              <div className="account-info-row"><small>E-posta adresi</small><strong>{user.email ?? '—'}</strong></div>
              <div className="account-info-row"><small>Hesap oluşturma</small><strong>{new Date(user.created_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })}</strong></div>
              <p>Profilin yalnızca bu hesaba aittir. Telefon numaran ve diğer profil bilgilerin herkese açık evrenlerde paylaşılmaz.</p>
              <Link href="/dashboard">Evrenlerini yönet ↗</Link>
            </aside>
          </div>
        )}
        {!error ? <AccountDataExport /> : null}
      </div>
    </main>
  );
}