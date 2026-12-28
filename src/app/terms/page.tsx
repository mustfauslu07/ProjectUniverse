import Link from 'next/link';

export const metadata = { title: 'Kullanım koşulları', description: 'Project Universe kullanım koşulları için yayın öncesi taslak.' };

export default function TermsPage() {
  return (
    <main className="legal-shell">
      <div className="legal-inner">
        <Link href="/" className="legal-back">← Project Universe</Link>
        <span className="eyebrow">KULLANIM · SORUMLULUK · ERİŞİM</span>
        <h1>Bir evren oluştur.<br/><em>Kuralları bilerek paylaş.</em></h1>
        <p className="legal-lead">Bu metin yayın öncesi ürün taslağıdır; tamamlanmış sözleşme, mesafeli satış sözleşmesi veya tüketici bilgilendirmesi değildir.</p>
        <section><h2>İçerik hakları</h2><p>Yüklediğin fotoğraf, metin, ses ve diğer materyaller üzerinde gerekli kullanım haklarına sahip olmalısın. Başka kişilerin görüntülerini, özel bilgilerini veya telifli müzikleri izin ve hukuki dayanak olmadan yüklememelisin.</p></section>
        <section><h2>Yayın ve erişim</h2><p>Yayınladığın evrenler seçtiğin erişim türüne göre çalışır. Bağlantı ile erişim seçeneğinde bağlantıyı alan kişiler sayfayı görebilir. Şifre koruması seçeneğinde ziyaretçinin doğru şifre girmesi gerekir. Bağlantının paylaşımını sen yönetirsin.</p></section>
        <section><h2>Hizmet ve hosting</h2><p>Hosting süresi, paket kapsamı, yenileme, yayın kesintisi, veri saklama ve destek koşulları satış paketleri kesinleştirildiğinde açıkça belirtilmelidir. Mevcut sürümde otomatik ödeme, yenileme ve iade iş akışı etkin değildir.</p></section>
        <section><h2>Yasaklı kullanım</h2><p>Hizmeti hukuka aykırı, taciz edici, başkalarının mahremiyetini ihlal eden veya fikrî mülkiyet haklarını çiğneyen içerikler için kullanamazsın.</p></section>
        <section><h2>İşletme ve satış öncesi tamamlanacak hükümler</h2><ul><li>İşletme unvanı, adresi, vergi/iletişim bilgileri.</li><li>Fiyat, ödeme, fatura, teslimat, iptal ve iade koşulları.</li><li>Hosting başlama/bitiş, yenileme ve veri silme takvimi.</li><li>Teknik destek kapsamı, hizmet seviyesi ve kesinti prosedürü.</li><li>Uygulanacak hukuk ve tüketici uyuşmazlığı süreçleri.</li></ul></section>
        <p className="legal-warning">Bu koşullar gerçek ticari model ve yürürlükteki tüketici mevzuatına göre hukuk danışmanı tarafından tamamlanmalıdır. Şu an ücretli sipariş veya otomatik ödeme alınmamalıdır.</p>
        <Link href="/privacy" className="legal-inline-link">Gizlilik bilgilendirmesi →</Link>
      </div>
    </main>
  );
}
