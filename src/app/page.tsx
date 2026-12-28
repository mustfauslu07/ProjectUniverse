import Link from 'next/link';

const demos = [
  {
    number: '01',
    title: 'Cosmic Timeline',
    subtitle: 'İki yolun aynı evrende buluşması.',
    description: 'Birbirine dolanan iki inci yıldız, tek bir birleşme anı ve size özel gökyüzü.',
    href: '/u/demo-turkce',
    kind: 'cosmic',
    label: 'KEŞFEDİLEBİLİR EVREN',
    action: 'Evreni keşfet',
  },
  {
    number: '02',
    title: 'Cinematic Story',
    subtitle: 'Birlikte yazılan bir film gibi.',
    description: 'Tam ekran fotoğraflar, bölüm bölüm açılan bir hikâye ve sinematik geçişler.',
    href: '/u/demo-cinematic',
    kind: 'cinematic',
    label: 'SİNEMATİK HİKÂYE',
    action: 'Hikâyeyi izle',
  },
  {
    number: '03',
    title: 'Memory Journal',
    subtitle: 'Dokunabileceğin bir anı defteri.',
    description: 'Gerçek bir kitap gibi açılan sayfalar, fotoğraflar ve sinematik anı geçişleri.',
    href: '/u/demo-journal',
    kind: 'journal',
    label: 'NOSTALJİK DEFTER',
    action: 'Defteri karıştır',
  },
];

export default function HomePage() {
  return (
    <main className="home-v2" id="home-top">
      <div className="home-v2-stars" aria-hidden="true" />
      <header className="home-nav-v2">
        <Link href="/" className="home-brand">PROJECT <span>UNIVERSE</span></Link>
        <nav aria-label="Ana menü">
          <a href="#experiences">Deneyimler</a>
          <Link href="/birthday">Doğum günü</Link>
          <a href="#how-it-works">Nasıl çalışır?</a>
        </nav>
        <div className="home-auth-actions" aria-label="Hesap işlemleri">
          <Link href="/auth?mode=login" className="home-auth-login">Giriş Yap</Link>
          <Link href="/auth?mode=register" className="home-auth-register">Kayıt Ol</Link>
        </div>
        <Link href="/studio" className="home-nav-cta">Kendi hediyeni tasarla <span>↗</span></Link>
        <details className="home-mobile-menu">
          <summary aria-label="Menüyü aç veya kapat"><i /><i /><i /></summary>
          <div className="home-mobile-menu-panel">
            <a href="#experiences">Deneyimler</a>
            <Link href="/birthday">Doğum günü</Link>
            <a href="#how-it-works">Nasıl çalışır?</a>
            <div className="home-mobile-auth-actions" aria-label="Giriş ve kayıt">
              <Link href="/auth?mode=login" className="home-mobile-auth-login">Giriş Yap</Link>
              <Link href="/auth?mode=register" className="home-mobile-auth-register">Kayıt Ol</Link>
            </div>
            <Link href="/studio" className="home-mobile-menu-cta">Kendi hediyeni tasarla ↗</Link>
          </div>
        </details>
      </header>

      <section className="home-hero-v2">
        <div className="home-hero-copy-v2">
          <div className="home-kicker"><i /> KİŞİYE ÖZEL DİJİTAL HEDİYELER</div>
          <h1>Anılarınız<br />bir <em>deneyime</em><br />dönüşsün.</h1>
          <p>Birlikte yaşadığınız anları sıradan bir albümde bırakmayın. Fotoğraflarınızı, tarihlerinizi ve size özel kelimeleri; keşfedilen, izlenen ve hatırlanan bir dijital hediyeye dönüştürün.</p>
          <div className="home-hero-actions">
            <Link href="/studio" className="home-primary-cta">Hikâyeni oluşturmaya başla <span>↗</span></Link>
            <Link href="#experiences" className="home-secondary-cta">Deneyimleri incele <span>↓</span></Link>
          </div>
          <div className="home-hero-note"><span>✦</span> Fotoğraflarınız ve hikâyeniz, tamamen size özel.</div>
        </div>

        <div className="home-hero-art" aria-label="Project Universe deneyimlerinden örnek görsel kompozisyon">
          <div className="home-art-orbit home-art-orbit-one" />
          <div className="home-art-orbit home-art-orbit-two" />
          <div className="home-art-core"><span>✦</span><b>OUR</b><small>UNIVERSE</small></div>
          <div className="home-photo-frame home-photo-frame-back">
            <div className="home-photo-image home-photo-image-one" />
            <span>30 ARALIK</span>
          </div>
          <div className="home-photo-frame home-photo-frame-front">
            <div className="home-photo-image home-photo-image-two" />
            <span>birlikte, hep.</span>
          </div>
          <div className="home-art-caption"><i /> HER HİKÂYE BAŞKA BİR EVREN</div>
          <div className="home-art-floating-star home-star-a">✧</div>
          <div className="home-art-floating-star home-star-b">✦</div>
        </div>
      </section>

      <section className="home-proofline" aria-label="Project Universe özellikleri">
        <article><span>01</span><div><strong>Size özel içerik</strong><small>Fotoğraf, tarih, mektup ve müzik.</small></div></article>
        <i aria-hidden="true" />
        <article><span>02</span><div><strong>Dört farklı anlatım</strong><small>Kozmik, sinematik, defter ve kutlama.</small></div></article>
        <i aria-hidden="true" />
        <article><span>03</span><div><strong>Önizle ve paylaş</strong><small>Hediyeni tamamla, bağlantını gönder.</small></div></article>
      </section>

      <section className="home-statement">
        <span>SADECE BİR LİNK DEĞİL.</span>
        <p>Birlikte yaşadıklarınızın <em>özenle hazırlanmış</em> küçük bir dünyası.</p>
        <div className="home-statement-line" />
      </section>

      <section className="home-experiences-v2" id="experiences">
        <div className="home-section-heading">
          <div><span className="home-kicker"><i /> SANA ÖZEL DÖRT DENEYİM</span><h2>Hikâyen hangi<br /><em>formda yaşasın?</em></h2></div>
          <p>Kozmik bir yolculuk, sinematik bir hikâye, sayfa sayfa açılan bir defter veya kişiye özel bir doğum günü. Her deneyim kendi atmosferine sahip.</p>
        </div>

        <div className="home-experience-list">
          {demos.map((demo) => (
            <article className={`home-experience-row home-experience-${demo.kind}`} key={demo.kind}>
              <Link href={demo.href} className="home-experience-art" aria-label={`${demo.title} demosunu aç`}>
                <span className="home-experience-art-label">{demo.label}</span>
                {demo.kind === 'cosmic' ? (
                  <div className="home-cosmic-scene" aria-hidden="true">
                    <i className="home-cosmic-orbit home-cosmic-orbit-a" /><i className="home-cosmic-orbit home-cosmic-orbit-b" />
                    <b className="home-cosmic-star home-cosmic-star-a" /><b className="home-cosmic-star home-cosmic-star-b" />
                    <span className="home-cosmic-date">30 DEC</span>
                  </div>
                ) : null}
                {demo.kind === 'cinematic' ? (
                  <div className="home-cinema-scene" aria-hidden="true">
                    <i className="home-cinema-frame home-cinema-frame-a" /><i className="home-cinema-frame home-cinema-frame-b" />
                    <span>our story<br /><em>in moments</em></span>
                  </div>
                ) : null}
                {demo.kind === 'journal' ? (
                  <div className="home-journal-scene" aria-hidden="true">
                    <i className="home-journal-paper home-journal-paper-a" /><i className="home-journal-paper home-journal-paper-b" />
                    <span>little<br /><em>memories</em><small>VOL. 01</small></span>
                  </div>
                ) : null}
                <span className="home-art-link">ÖRNEĞİ GÖR ↗</span>
              </Link>
              <div className="home-experience-info">
                <span className="home-experience-number">{demo.number} / 03 · DENEYİM</span>
                <h3>{demo.title}</h3>
                <strong>{demo.subtitle}</strong>
                <p>{demo.description}</p>
                <Link href={demo.href}>{demo.action} <span>↗</span></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-birthday-feature">
        <div className="home-birthday-art" aria-hidden="true">
          <div className="home-birthday-glow" />
          <div className="home-birthday-cake"><i /><b /><span>✦</span></div>
          <div className="home-birthday-floating">♡</div>
        </div>
        <div className="home-birthday-copy">
          <span className="home-kicker"><i /> ÖZEL GÜNÜNÜ UNUTULMAZ KIL</span>
          <h2>Bir doğum günü.<br /><em>Yalnızca ona ait</em><br />bir kutlama.</h2>
          <p>İçten bir mektup, birlikte çekilmiş fotoğraflar, küçük sürprizler ve yalnızca ona ait bir sayfa. Doğum gününü tek bir bağlantının içine sığan özel bir deneyime dönüştür.</p>
          <Link href="/birthday" className="home-primary-cta">Doğum günü örneğini gör <span>↗</span></Link>
        </div>
      </section>

      <section className="home-how" id="how-it-works">
        <div className="home-section-heading home-how-heading">
          <div><span className="home-kicker"><i /> KARMAŞIK DEĞİL, KİŞİSEL</span><h2>Üç adımda<br /><em>sana ait bir hediye.</em></h2></div>
          <p>Teknik ayrıntılarla uğraşmadan, hikâyenin en güzel tarafına odaklan.</p>
        </div>
        <div className="home-how-grid">
          <article><span>01</span><i>✧</i><h3>Bir anlatım seç</h3><p>Uzay, sinematik hikâye, anı defteri veya doğum günü sayfası.</p></article>
          <article><span>02</span><i>✦</i><h3>Anılarını ekle</h3><p>Fotoğraflarını, tarihlerini ve yalnızca size anlamlı gelen cümleleri yerleştir.</p></article>
          <article><span>03</span><i>↗</i><h3>Hediyeni paylaş</h3><p>Önizle, son dokunuşları yap ve özel bağlantını sevdiklerine gönder.</p></article>
        </div>
      </section>

      <section className="home-final-cta">
        <span className="home-kicker"><i /> HİKÂYENİZ BURADA BAŞLAYABİLİR</span>
        <h2>Güzel anılar<br /><em>özenle anlatılmayı hak eder.</em></h2>
        <Link href="/studio" className="home-primary-cta">Kendi evrenini oluştur <span>↗</span></Link>
      </section>

      <footer className="home-footer-v2">
        <Link href="/" className="home-brand">PROJECT <span>UNIVERSE</span></Link>
        <p>Her hikâye, kendine ait bir evreni hak eder.</p>
        <div><Link href="/birthday">Doğum günü</Link><Link href="/auth?mode=login">Hesabım</Link><Link href="/studio">Studio</Link><Link href="/privacy">Gizlilik</Link><Link href="/terms">Kullanım koşulları</Link></div>
      </footer>
    </main>
  );
}