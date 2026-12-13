'use client';

import { useMemo, useState } from 'react';

type Customer = {
  id: string; email: string; fullName: string; createdAt: string;
  lastSignInAt: string | null; universeCount: number; publishedCount: number;
};
type Project = {
  id: string; title: string; publicSlug: string | null;
  status: 'draft' | 'published' | 'archived'; accessMode: 'unlisted' | 'password';
  expiresAt: string | null; updatedAt: string; ownerEmail: string;
};
type Order = {
  id: string; packageCode: string;
  status: 'pending' | 'paid' | 'in_progress' | 'delivered' | 'cancelled' | 'refunded';
  currency: string; amountMinor: number; createdAt: string; customerEmail: string;
};
type Tab = 'customers' | 'projects' | 'orders';

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' });
}

function formatMoney(amountMinor: number, currency: string) {
  try {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: currency || 'TRY' }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency}`;
  }
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    draft: 'Taslak', published: 'Yayında', archived: 'Arşiv',
    pending: 'Bekliyor', paid: 'Ödendi', in_progress: 'İşlemde',
    delivered: 'Teslim edildi', cancelled: 'İptal', refunded: 'İade',
  };
  return labels[status] ?? status;
}

export function AdminOverview({ customers, projects, orders }: {
  customers: Customer[]; projects: Project[]; orders: Order[];
}) {
  const [tab, setTab] = useState<Tab>('customers');
  const [query, setQuery] = useState('');
  const now = Date.now();
  const expiredCount = projects.filter((project) => project.expiresAt && new Date(project.expiresAt).getTime() <= now).length;
  const filteredCustomers = useMemo(() => customers.filter((item) =>
    `${item.email} ${item.fullName} ${item.id}`.toLocaleLowerCase('tr-TR').includes(query.trim().toLocaleLowerCase('tr-TR'))
  ), [customers, query]);
  const filteredProjects = useMemo(() => projects.filter((item) =>
    `${item.title} ${item.ownerEmail} ${item.publicSlug ?? ''} ${item.status}`.toLocaleLowerCase('tr-TR').includes(query.trim().toLocaleLowerCase('tr-TR'))
  ), [projects, query]);
  const filteredOrders = useMemo(() => orders.filter((item) =>
    `${item.customerEmail} ${item.packageCode} ${item.status} ${item.id}`.toLocaleLowerCase('tr-TR').includes(query.trim().toLocaleLowerCase('tr-TR'))
  ), [orders, query]);

  return (
    <>
      <section className="admin-stats-grid" aria-label="Genel durum">
        <article className="admin-stat-card"><span>TOPLAM MÜŞTERİ</span><strong>{customers.length}</strong><small>Kayıtlı hesap</small></article>
        <article className="admin-stat-card"><span>TOPLAM EVREN</span><strong>{projects.length}</strong><small>{projects.filter((item) => item.status === 'published').length} yayınlanmış</small></article>
        <article className="admin-stat-card"><span>SÜRESİ DOLAN</span><strong>{expiredCount}</strong><small>Hosting kontrolü gereken</small></article>
        <article className="admin-stat-card"><span>SİPARİŞ</span><strong>{orders.length}</strong><small>{orders.filter((item) => item.status === 'pending').length} bekleyen</small></article>
      </section>

      <section className="admin-data-panel">
        <div className="admin-panel-heading">
          <div><span>OPERASYON</span><h2>Kayıtları incele.</h2></div>
          <label className="admin-search"><span>ARA</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="E-posta, ad, evren veya sipariş…" /></label>
        </div>
        <div className="admin-tabs" role="tablist" aria-label="Yönetim kayıtları">
          <button type="button" role="tab" aria-selected={tab === 'customers'} className={tab === 'customers' ? 'is-active' : ''} onClick={() => setTab('customers')}>Müşteriler ({customers.length})</button>
          <button type="button" role="tab" aria-selected={tab === 'projects'} className={tab === 'projects' ? 'is-active' : ''} onClick={() => setTab('projects')}>Evrenler ({projects.length})</button>
          <button type="button" role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? 'is-active' : ''} onClick={() => setTab('orders')}>Siparişler ({orders.length})</button>
        </div>

        {tab === 'customers' ? (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Müşteri</th><th>Kayıt tarihi</th><th>Son giriş</th><th>Evren</th></tr></thead><tbody>
            {filteredCustomers.map((item) => <tr key={item.id}><td><strong>{item.fullName}</strong><small>{item.email}</small></td><td>{formatDate(item.createdAt)}</td><td>{formatDate(item.lastSignInAt)}</td><td>{item.universeCount} <small>({item.publishedCount} yayında)</small></td></tr>)}
            {!filteredCustomers.length ? <tr><td colSpan={4} className="admin-empty-cell">Eşleşen müşteri bulunamadı.</td></tr> : null}
          </tbody></table></div>
        ) : null}

        {tab === 'projects' ? (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Evren</th><th>Sahip</th><th>Durum</th><th>Hosting bitişi</th><th>Güncelleme</th></tr></thead><tbody>
            {filteredProjects.map((item) => <tr key={item.id}><td><strong>{item.title}</strong><small>{item.accessMode === 'password' ? 'Şifreli erişim' : 'Bağlantı erişimi'} · {item.publicSlug ?? 'Henüz yayınlanmadı'}</small></td><td>{item.ownerEmail}</td><td><span className={`admin-status admin-status-${item.status}`}>{statusLabel(item.status)}</span></td><td>{formatDate(item.expiresAt)}</td><td>{formatDate(item.updatedAt)}</td></tr>)}
            {!filteredProjects.length ? <tr><td colSpan={5} className="admin-empty-cell">Eşleşen evren bulunamadı.</td></tr> : null}
          </tbody></table></div>
        ) : null}

        {tab === 'orders' ? (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Müşteri</th><th>Paket</th><th>Durum</th><th>Tutar</th><th>Tarih</th></tr></thead><tbody>
            {filteredOrders.map((item) => <tr key={item.id}><td>{item.customerEmail}</td><td>{item.packageCode}</td><td><span className="admin-status">{statusLabel(item.status)}</span></td><td>{formatMoney(item.amountMinor, item.currency)}</td><td>{formatDate(item.createdAt)}</td></tr>)}
            {!filteredOrders.length ? <tr><td colSpan={5} className="admin-empty-cell">Eşleşen sipariş bulunamadı.</td></tr> : null}
          </tbody></table></div>
        ) : null}
      </section>
    </>
  );
}