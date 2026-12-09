import Link from 'next/link';

const experiences = [
  {
    number: '01',
    name: 'Cosmic Timeline',
    subtitle: 'İki yıldızın buluştuğu evren',
    description: 'Kuyruklu yıldızlar, 3D derinlik ve uzayda oluşan anı tarihleri.',
    href: '/u/demo-turkce',
    className: 'experience-preview cosmic-preview',
    tag: '3D · SİNEMATİK',
  },
  {
    number: '02',
    name: 'Cinematic Story',
    subtitle: 'Birlikte yazılan film gibi hikâye',
    description: 'Tam ekran fotoğraflar, bölüm bölüm ilerleyen bir anlatım ve sinematik geçişler.',
    href: '/u/demo-cinematic',
    className: 'experience-preview cinematic-preview',
    tag: 'FOTOĞRAF · HİKÂYE',
  },
  {
    number: '03',
    name: 'Memory Journal',
    subtitle: 'Dijital bir anı defteri',
    description: 'Polaroid fotoğraflar, el yazısı hissi ve sayfa sayfa açılan anılar.',
    href: '/u/demo-journal',
    className: 'experience-preview journal-preview',
    tag: 'NOSTALJİK · SICAK',
  },
];

export default function HomePage() {
  return (
    <main className="site-shell">
      <div className="site-stars" />
      <nav className="site-nav">
        <Link href="/" className="site-logo">PROJECT <span>UNIVERSE</span></Link>
        <div className="nav-links">
          <a href="#experiences">Deneyimler</a>
          <Link href="/u/demo-english">English demo</Link>
          <Link className="nav-cta" href="/auth">Hesabım</Link>
        </div>
      </nav>

      <section className="hero">
        <div className="eyebrow">A story, made into an experience</div>
        <h1>Memories that<br /><em>find their form.</em></h1>
        <p className="hero-copy">Fotoğraflarınızı, tarihleriniz ve size özel kelimeleri; keşfedilebilir, sinematik veya nostaljik bir dijital hediyeye dönüştürün. Hazır deneyimlerden birini seçin ya da sizin için özel olarak tasarlayalım.</p>
        <div className="hero-actions">
          <Link className="primary-button" href="/studio">Kendi evrenini oluştur</Link>
          <Link className="secondary-button" href="#experiences">Tasarımları keşfet</Link>
        </div>
      </section>

      <section className="experience-gallery" id="experiences">
        <div className="experience-gallery-heading">
          <div>
            <div className="eyebrow">THE EXPERIENCE COLLECTION</div>
            <h2>Her hikâyenin <em>bir yolu var.</em></h2>
          </div>
          <p>Üç farklı görünüm. Aynı kişisel anı sistemi. Sana en çok benzeyeni keşfet.</p>
        </div>
        <div className="experience-cards">
          {experiences.map((experience) => (
            <article className="experience-choice" key={experience.href}>
              <Link href={experience.href} className={experience.className} aria-label={`${experience.name} demosunu aç`}>
                <span className="preview-number">{experience.number}</span>
                {experience.className.includes('cosmic') ? (
                  <>
                    <span className="preview-comet preview-comet-one" />
                    <span className="preview-comet preview-comet-two" />
                    <span className="preview-star preview-star-one" />
                    <span className="preview-star preview-star-two" />
                    <span className="preview-date">30 DECEMBER</span>
                  </>
                ) : null}
                {experience.className.includes('cinematic') ? (
                  <>
                    <span className="cinema-photo cinema-photo-back" />
                    <span className="cinema-photo cinema-photo-front" />
                    <span className="cinema-title">our story<br /><i>in moments</i></span>
                  </>
                ) : null}
                {experience.className.includes('journal') ? (
                  <>
                    <span className="journal-card journal-card-back" />
                    <span className="journal-card journal-card-front"><i>✦</i><b>Our little<br />memories</b><small>VOL. 01</small></span>
                    <span className="journal-sticker">♡</span>
                  </>
                ) : null}
                <span className="preview-open">ÖRNEĞİ GÖR ↗</span>
              </Link>
              <div className="experience-choice-copy">
                <div className="experience-tag">{experience.tag}</div>
                <h3>{experience.name}</h3>
                <strong>{experience.subtitle}</strong>
                <p>{experience.description}</p>
                <Link href={experience.href} className="experience-text-link">Canlı demoyu keşfet <span>↗</span></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="service-choice">
        <div>
          <div className="eyebrow">MADE FOR YOU OR MADE BY YOU</div>
          <h2>Sen oluştur,<br /><em>ya da biz tasarlayalım.</em></h2>
        </div>
        <div className="service-copy">
          <p>Hazır deneyimlerden birini seçip kendi fotoğraflarınla kişiselleştirebilir veya tamamen sana özel bir tasarım için bizimle çalışabilirsin.</p>
          <Link className="primary-button" href="/studio">Başlamaya hazır ol</Link>
        </div>
      </section>

      <footer className="site-footer">An independent digital gift experience · Experience preview build</footer>
    </main>
  );
}
