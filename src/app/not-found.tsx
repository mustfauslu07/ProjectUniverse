import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="not-found">
      <div>
        <div className="eyebrow">A universe out of reach</div>
        <h1>Bu evren henüz burada değil.</h1>
        <p>Bağlantı hatalı, yayın süresi dolmuş veya bu evren henüz yayınlanmamış olabilir.</p>
        <Link className="primary-button" href="/">Ana sayfaya dön</Link>
      </div>
    </main>
  );
}
