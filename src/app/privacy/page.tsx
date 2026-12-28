import Link from 'next/link';

export const metadata = { title: 'Gizlilik ve kişisel veriler', description: 'Project Universe üzerinde kişisel verilerin işlenmesine ilişkin bilgilendirme taslağı.' };

export default function PrivacyPage() {
  return (
    <main className="legal-shell">
      <div className="legal-inner">
        <Link href="/" className="legal-back">← Project Universe</Link>
        <span className="eyebrow">GİZLİLİK · VERİLERİNİN KONTROLÜ</span>
        <h1>Hikâyen sana ait.<br/><em>Verilerin de öyle.</em></h1>
        <p className="legal-lead">Bu sayfa, Project Universe için hazırlanmış yayın öncesi bilgilendirme taslağıdır. İşletme bilgileri ve gerçek veri işleme süreçleri doğrulanmadan hukuki metin veya KVKK uyum beyanı olarak kullanılmamalıdır.</p>
        <section><h2>Hangi veriler işlenebilir?</h2><p>Hesap bilgileri (e-posta ve isteğe bağlı profil bilgileri), oluşturduğun evrenlerin metinleri, fotoğraf ve medya dosyaları, erişim ayarları, oturum güvenliği kayıtları ve varsa sipariş bilgileri.</p></section>
        <section><h2>Ne amaçla kullanılır?</h2><p>Hesabını yönetmek, taslaklarını kaydetmek, yayınladığın bağlantıları sunmak, şifre korumalı içerikleri doğrulamak, destek ve güvenlik süreçlerini yürütmek için.</p></section>
        <section><h2>Medya ve paylaşım</h2><p>Yüklenen medya dosyaları özel depoda tutulur. Yayınladığın bağlantı, erişim ayarına göre bağlantıya sahip kişilere veya şifreyi bilen ziyaretçilere içerik gösterebilir. Bağlantıyı gizli tutmak tek başına şifre koruması değildir.</p></section>
        <section><h2>Veri saklama ve hak talepleri</h2><p>Hesap sayfandan erişilebilir kayıtlarını JSON olarak dışa aktarabilirsin. Silme, düzeltme, saklama süresi ve başvuru süreçleri; veri sorumlusu, iletişim kanalı, gerçek saklama süreleri ve yedekleme politikası belirlendikten sonra burada açıklanmalıdır.</p></section>
        <section><h2>Yayın öncesi doldurulması gereken bilgiler</h2><ul><li>Veri sorumlusunun tam ticari/unvan bilgisi ve adresi.</li><li>KVKK başvuru ve iletişim e-posta adresi.</li><li>Supabase ve diğer hizmet sağlayıcıların veri aktarımı/konum bilgileri.</li><li>Kesin saklama süreleri, silme prosedürü ve yedek politikası.</li><li>Çerez/analitik kullanımı ve varsa üçüncü taraf aktarım detayları.</li></ul></section>
        <p className="legal-warning">Yayın engeli: Bu alanlar gerçek işletme ve teknik yapı bilgileriyle tamamlanıp hukuk danışmanı tarafından gözden geçirilmeden ücretli ve genel kullanıma açılmamalıdır.</p>
        <Link href="/terms" className="legal-inline-link">Kullanım koşulları taslağı →</Link>
      </div>
    </main>
  );
}
