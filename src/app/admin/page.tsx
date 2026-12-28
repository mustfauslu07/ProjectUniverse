import Link from 'next/link';
import { requireAdminContext } from '@/lib/admin/guard';
import { AdminOverview } from '@/components/admin/admin-overview';

export const metadata = { title: 'Yönetim merkezi', robots: { index: false, follow: false } };

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const { user, admin } = await requireAdminContext();

  const authUsers: Array<{ id: string; email?: string; created_at: string; last_sign_in_at?: string | null }> = [];
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw new Error(`Müşteri hesapları alınamadı: ${error.message}`);
    authUsers.push(...data.users.map((item) => ({
      id: item.id,
      email: item.email,
      created_at: item.created_at,
      last_sign_in_at: item.last_sign_in_at,
    })));
    if (data.users.length < 100) break;
  }

  const [profilesResult, universesResult, ordersResult] = await Promise.all([
    admin.from('customer_profiles').select('user_id, full_name, created_at'),
    admin.from('universes')
      .select('id, owner_id, title, public_slug, status, access_mode, hosting_expires_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(1000),
    admin.from('orders')
      .select('id, owner_id, package_code, order_status, currency, amount_minor, created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
  ]);

  if (profilesResult.error) throw new Error(`Müşteri profilleri alınamadı: ${profilesResult.error.message}`);
  if (universesResult.error) throw new Error(`Evren kayıtları alınamadı: ${universesResult.error.message}`);
  if (ordersResult.error) throw new Error(`Sipariş kayıtları alınamadı: ${ordersResult.error.message}`);

  const profileByUser = new Map(profilesResult.data.map((profile) => [profile.user_id, profile.full_name]));
  const emailByUser = new Map(authUsers.map((item) => [item.id, item.email ?? 'E-posta yok']));
  const universeCounts = new Map<string, { total: number; published: number }>();
  for (const universe of universesResult.data) {
    const current = universeCounts.get(universe.owner_id) ?? { total: 0, published: 0 };
    current.total += 1;
    if (universe.status === 'published') current.published += 1;
    universeCounts.set(universe.owner_id, current);
  }

  const customers = authUsers.map((item) => {
    const counts = universeCounts.get(item.id) ?? { total: 0, published: 0 };
    return {
      id: item.id,
      email: item.email ?? 'E-posta yok',
      fullName: profileByUser.get(item.id) || '—',
      createdAt: item.created_at,
      lastSignInAt: item.last_sign_in_at ?? null,
      universeCount: counts.total,
      publishedCount: counts.published,
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const projects = universesResult.data.map((item) => ({
    id: item.id,
    title: item.title,
    publicSlug: item.public_slug,
    status: item.status,
    accessMode: item.access_mode,
    expiresAt: item.hosting_expires_at,
    updatedAt: item.updated_at,
    ownerEmail: emailByUser.get(item.owner_id) ?? 'Hesap bulunamadı',
  }));

  const orders = ordersResult.data.map((item) => ({
    id: item.id,
    packageCode: item.package_code,
    status: item.order_status,
    currency: item.currency.trim(),
    amountMinor: item.amount_minor,
    createdAt: item.created_at,
    customerEmail: emailByUser.get(item.owner_id) ?? 'Hesap bulunamadı',
  }));

  return (
    <main className="dashboard-shell">
      <div className="dashboard-inner admin-page-inner">
        <div className="admin-page-topline">
          <div>
            <div className="eyebrow">PROJECT UNIVERSE · ADMIN</div>
            <h1>Yönetim merkezi.</h1>
            <p className="dashboard-note">Yönetici oturumu: <strong>{user.email ?? user.id}</strong></p>
          </div>
          <div className="admin-top-actions">
            <Link className="dashboard-new-button" href="/dashboard">Müşteri paneli</Link>
            <Link className="dashboard-new-button" href="/account">Hesap ayarları</Link>
          </div>
        </div>

        <AdminOverview customers={customers} projects={projects} orders={orders} />
        <p className="admin-footnote">Bu ilk sürüm salt okunurdur. Müşteri hesapları, evrenler ve siparişlerde değişiklik veya silme işlemi yapmaz. Listelerde en fazla 1.000 evren ve 1.000 sipariş gösterilir.</p>
      </div>
    </main>
  );
}