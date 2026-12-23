$ErrorActionPreference = 'Stop'

$root = (Get-Location).Path
$componentPath = Join-Path $root 'src\components\admin\admin-overview.tsx'
$cssPath = Join-Path $root 'src\app\globals.css'
$detailDirectory = Join-Path $root 'src\app\admin\customers'
$detailPath = Join-Path $detailDirectory '[customerId]\page.tsx'

foreach ($path in @($componentPath, $cssPath)) {
    if (-not (Test-Path -LiteralPath $path)) {
        throw "Gerekli dosya bulunamadi: $path"
    }
}
if (Test-Path -LiteralPath $detailPath) {
    throw "Musteri detay sayfasi zaten mevcut: $detailPath. Once mevcut dosyayi incele."
}

# Update the existing customer table with a detail link.
$component = Get-Content -LiteralPath $componentPath -Raw -Encoding UTF8
if (-not $component.Contains("import Link from 'next/link';")) {
    $component = [regex]::Replace(
        $component,
        "(?m)^'use client';\s*",
        "'use client';`r`n`r`nimport Link from 'next/link';`r`n",
        1
    )
}

$oldHeader = '<th>Müşteri</th><th>Kayıt tarihi</th><th>Son giriş</th><th>Evren</th></tr>'
$newHeader = '<th>Müşteri</th><th>Kayıt tarihi</th><th>Son giriş</th><th>Evren</th><th>Detay</th></tr>'
if ($component.Contains($oldHeader)) {
    $component = $component.Replace($oldHeader, $newHeader)
} elseif (-not $component.Contains($newHeader)) {
    throw 'Musteri tablosu basligi beklenen yapida degil; dosya degistirilmedi.'
}

$oldRow = '{filteredCustomers.map((item) => <tr key={item.id}><td><strong>{item.fullName}</strong><small>{item.email}</small></td><td>{formatDate(item.createdAt)}</td><td>{formatDate(item.lastSignInAt)}</td><td>{item.universeCount} <small>({item.publishedCount} yayında)</small></td></tr>)}'
$newRow = '{filteredCustomers.map((item) => <tr key={item.id}><td><strong>{item.fullName}</strong><small>{item.email}</small></td><td>{formatDate(item.createdAt)}</td><td>{formatDate(item.lastSignInAt)}</td><td>{item.universeCount} <small>({item.publishedCount} yayında)</small></td><td><Link className="admin-customer-detail-link" href={`/admin/customers/${item.id}`}>İncele ↗</Link></td></tr>)}'
if ($component.Contains($oldRow)) {
    $component = $component.Replace($oldRow, $newRow)
} elseif (-not $component.Contains($newRow)) {
    throw 'Musteri tablosu satiri beklenen yapida degil; dosya degistirilmedi.'
}

$oldEmpty = '<tr><td colSpan={4} className="admin-empty-cell">Eşleşen müşteri bulunamadı.</td></tr>'
$newEmpty = '<tr><td colSpan={5} className="admin-empty-cell">Eşleşen müşteri bulunamadı.</td></tr>'
if ($component.Contains($oldEmpty)) {
    $component = $component.Replace($oldEmpty, $newEmpty)
}
Set-Content -LiteralPath $componentPath -Value $component -Encoding UTF8

# Build the server-rendered customer detail page. All reads use the verified admin client.
New-Item -ItemType Directory -Force -Path (Join-Path $detailDirectory '[customerId]') | Out-Null
$detailPage = @'
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminContext } from '@/lib/admin/guard';

export const dynamic = 'force-dynamic';

interface CustomerDetailPageProps {
  params: Promise<{ customerId: string }>;
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Istanbul',
  });
}

function formatMoney(amountMinor: number, currency: string) {
  try {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: currency || 'TRY',
    }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency}`;
  }
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    draft: 'Taslak',
    published: 'Yayında',
    archived: 'Arşiv',
    pending: 'Bekliyor',
    paid: 'Ödendi',
    in_progress: 'İşlemde',
    delivered: 'Teslim edildi',
    cancelled: 'İptal',
    refunded: 'İade',
  };
  return labels[status] ?? status;
}

export default async function AdminCustomerDetailPage({ params }: CustomerDetailPageProps) {
  const { customerId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(customerId)) {
    notFound();
  }

  const { admin } = await requireAdminContext();

  const [authResult, profileResult, universesResult, ordersResult] = await Promise.all([
    admin.auth.admin.getUserById(customerId),
    admin
      .from('customer_profiles')
      .select('user_id, full_name, phone, created_at, updated_at')
      .eq('user_id', customerId)
      .maybeSingle(),
    admin
      .from('universes')
      .select('id, title, public_slug, status, access_mode, hosting_expires_at, published_at, created_at, updated_at')
      .eq('owner_id', customerId)
      .order('updated_at', { ascending: false })
      .limit(1000),
    admin
      .from('orders')
      .select('id, package_code, order_status, currency, amount_minor, hosting_days, created_at, paid_at, universe_id')
      .eq('owner_id', customerId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (authResult.error || !authResult.data.user) notFound();
  if (profileResult.error) throw new Error(`Müşteri profili alınamadı: ${profileResult.error.message}`);
  if (universesResult.error) throw new Error(`Müşteri evrenleri alınamadı: ${universesResult.error.message}`);
  if (ordersResult.error) throw new Error(`Müşteri siparişleri alınamadı: ${ordersResult.error.message}`);

  const customer = authResult.data.user;
  const profile = profileResult.data;
  const universes = universesResult.data;
  const orders = ordersResult.data;
  const publishedCount = universes.filter((item) => item.status === 'published').length;
  const completedOrderCount = orders.filter((item) =>
    item.order_status === 'paid' || item.order_status === 'in_progress' || item.order_status === 'delivered'
  ).length;

  return (
    <main className="dashboard-shell">
      <div className="dashboard-inner admin-page-inner">
        <div className="admin-page-topline">
          <div>
            <div className="eyebrow">PROJECT UNIVERSE · ADMIN · CUSTOMER</div>
            <h1>Müşteri detayı.</h1>
            <p className="dashboard-note">{customer.email ?? 'E-posta adresi yok'}</p>
          </div>
          <div className="admin-top-actions">
            <Link className="dashboard-new-button" href="/admin">← Yönetim merkezine dön</Link>
          </div>
        </div>

        <section className="admin-customer-overview">
          <article className="admin-detail-card">
            <span>MÜŞTERİ PROFİLİ</span>
            <h2>{profile?.full_name || 'İsimsiz müşteri'}</h2>
            <div className="admin-detail-row"><small>E-posta</small><strong>{customer.email ?? '—'}</strong></div>
            <div className="admin-detail-row"><small>Telefon</small><strong>{profile?.phone || 'Belirtilmemiş'}</strong></div>
            <div className="admin-detail-row"><small>Hesap oluşturma</small><strong>{formatDate(customer.created_at)}</strong></div>
            <div className="admin-detail-row"><small>Son giriş</small><strong>{formatDate(customer.last_sign_in_at)}</strong></div>
            <div className="admin-detail-row"><small>Müşteri kimliği</small><strong className="admin-customer-id">{customer.id}</strong></div>
          </article>

          <div className="admin-customer-side">
            <article className="admin-detail-card">
              <span>EVREN ÖZETİ</span>
              <strong className="admin-detail-number">{universes.length}</strong>
              <small>{publishedCount} yayınlanmış · {universes.length - publishedCount} diğer</small>
            </article>
            <article className="admin-detail-card">
              <span>SİPARİŞ ÖZETİ</span>
              <strong className="admin-detail-number">{orders.length}</strong>
              <small>{completedOrderCount} ödenmiş / işlemde / teslim edilmiş</small>
            </article>
          </div>
        </section>

        <section className="admin-data-panel admin-customer-section">
          <div className="admin-panel-heading"><div><span>MÜŞTERİYE AİT</span><h2>Evrenleri.</h2></div></div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Evren</th><th>Durum</th><th>Erişim</th><th>Yayın tarihi</th><th>Hosting bitişi</th><th>Son güncelleme</th></tr></thead>
              <tbody>
                {universes.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.title}</strong>
                      <small>{item.public_slug ?? 'Henüz yayın bağlantısı yok'}</small>
                      {item.public_slug && item.status === 'published' ? (
                        <small><Link className="admin-customer-detail-link" href={`/u/${item.public_slug}`} target="_blank" rel="noreferrer">Yayını aç ↗</Link></small>
                      ) : null}
                    </td>
                    <td><span className={`admin-status admin-status-${item.status}`}>{statusLabel(item.status)}</span></td>
                    <td>{item.access_mode === 'password' ? 'Şifreli' : 'Bağlantıyla'}</td>
                    <td>{formatDate(item.published_at)}</td>
                    <td>{formatDate(item.hosting_expires_at)}</td>
                    <td>{formatDate(item.updated_at)}</td>
                  </tr>
                ))}
                {!universes.length ? <tr><td colSpan={6} className="admin-empty-cell">Bu müşterinin henüz bir evreni yok.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <p className="admin-footnote">En fazla 1.000 evren gösterilir. Bu ekran kayıtları değiştirmez veya silmez.</p>
        </section>

        <section className="admin-data-panel admin-customer-section">
          <div className="admin-panel-heading"><div><span>MÜŞTERİYE AİT</span><h2>Sipariş geçmişi.</h2></div></div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Paket</th><th>Durum</th><th>Tutar</th><th>Hosting</th><th>Oluşturma</th><th>Ödeme</th></tr></thead>
              <tbody>
                {orders.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.package_code}</strong><small>{item.universe_id ?? 'Evren bağlantısı yok'}</small></td>
                    <td><span className="admin-status">{statusLabel(item.order_status)}</span></td>
                    <td>{formatMoney(item.amount_minor, item.currency)}</td>
                    <td>{item.hosting_days} gün</td>
                    <td>{formatDate(item.created_at)}</td>
                    <td>{formatDate(item.paid_at)}</td>
                  </tr>
                ))}
                {!orders.length ? <tr><td colSpan={6} className="admin-empty-cell">Bu müşteri için sipariş kaydı bulunmuyor.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <p className="admin-footnote">En fazla 100 sipariş gösterilir. Bunlar mevcut sipariş kayıtlarıdır; bu ekran ödeme işlemi yapmaz.</p>
        </section>
      </div>
    </main>
  );
}
'@
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $detailPath) | Out-Null
Set-Content -LiteralPath $detailPath -Value $detailPage -Encoding UTF8

# Add styling without disturbing existing admin styles.
$css = Get-Content -LiteralPath $cssPath -Raw -Encoding UTF8
if (-not $css.Contains('.admin-customer-overview')) {
    $cssAddition = @'

/* Admin customer detail */
.admin-customer-overview{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(260px,.6fr);gap:14px;margin:22px 0}
.admin-detail-card{padding:22px;border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.025)}
.admin-detail-card>span{display:block;font-size:8px;letter-spacing:.2em;color:#c7ab7c}
.admin-detail-card h2{font:400 30px 'Cormorant Garamond',serif;margin:10px 0 16px;color:#f0e4d0}
.admin-detail-row{display:grid;grid-template-columns:minmax(110px,.35fr) minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.07)}
.admin-detail-row small,.admin-customer-side small{font-size:9px;color:#8f8990}
.admin-detail-row strong{font-size:10px;font-weight:500;color:#e9e0d4;overflow-wrap:anywhere}
.admin-detail-row .admin-customer-id{font-size:9px}
.admin-customer-side{display:grid;gap:14px}
.admin-detail-number{display:block;margin:12px 0 4px;font:500 38px 'Cormorant Garamond',serif;color:#f0e4d0}
.admin-customer-section{margin-top:16px}
.admin-customer-detail-link{color:#e7c98c;text-decoration:none;font-size:9px}
.admin-customer-detail-link:hover{text-decoration:underline}
@media(max-width:760px){.admin-customer-overview{grid-template-columns:1fr}.admin-detail-card{padding:18px}.admin-detail-row{grid-template-columns:105px minmax(0,1fr)}}
'@
    Set-Content -LiteralPath $cssPath -Value ($css + $cssAddition) -Encoding UTF8
}

Write-Host ''
Write-Host 'Musteri detay ekrani eklendi.' -ForegroundColor Green
Write-Host 'Olusturulan / degisen dosyalar:'
Write-Host '  src/components/admin/admin-overview.tsx'
Write-Host '  src/app/admin/customers/[customerId]/page.tsx'
Write-Host '  src/app/globals.css'
Write-Host ''
Write-Host 'SQL migration gerekmiyor. Simdi typecheck ve build calistir.'
