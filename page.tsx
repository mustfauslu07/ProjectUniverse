import Link from 'next/link';
import s from './home.module.css';

const experiences = [
  { name: 'Cosmic Timeline', line: 'İki yol, tek bir gökyüzü', text: 'İki kuyruklu yıldız ilerledikçe anılarınız tarihleriyle birlikte uzayda belirir.', href: '/u/demo-turkce', look: s.sky, photo: '/memories/demo-start.svg', caption: '30 Aralık' },
  { name: 'Cinematic Story', line: 'Sizin filminiz', text: 'Tam ekran fotoğraflar, bölüm bölüm açılan bir hikâye.', href: '/u/demo-cinematic', look: s.film, photo: '/memories/demo-memory.svg', caption: 'Birinci bölüm' },
  { name: 'Memory Journal', line: 'Sayfa sayfa anılar', text: 'Kapağı açılan bir defter, içinde polaroidler ve notlar.', href: '/u/demo-journal', look: s.book, photo: '/memories/demo-future.svg', caption: 'bizim küçük defterimiz' },
];

export default function HomePage() {
  return (
    <main className={s.page}>
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT@0,9..144,300..500,100&family=Figtree:wght@400;500;600&family=Caveat:wght@500&display=swap" />
      <nav className={s.nav}>
        <Link href="/" className={s.logo}>Project Universe</Link>
        <div className={s.links}>
          <a href="#ornekler">Örnekler</a>
          <Link href="/u/demo-english">English demo</Link>
          <Link href="/auth">Hesabım</Link>
        </div>
      </nav>

      <section className={s.hero}>
        <div>
          <h1>Ona anılarınızdan bir hediye yapın.</h1>
          <p>Fotoğraflarınızı, tarihlerinizi ve yalnızca ikinizin anlayacağı cümleleri ekleyin. Ortaya, ona gönderebileceğiniz bir sayfa çıksın.</p>
          <div className={s.actions}>
            <Link className={s.button} href="/studio">Hediyeni hazırla</Link>
            <a className={s.plain} href="#ornekler">Önce örneklere bak</a>
          </div>
        </div>
        <div className={s.pile} aria-hidden="true">
          <figure><img src="/memories/demo-memory.svg" alt="" /><figcaption>o gün hava buz gibiydi</figcaption></figure>
          <figure><img src="/memories/demo-start.svg" alt="" /><figcaption>her şeyin başladığı gün</figcaption></figure>
        </div>
      </section>

      <section id="ornekler" className={s.list}>
        <h2>Aynı anılar, üç ayrı anlatım</h2>
        {experiences.map((e) => (
          <article key={e.href} className={s.row}>
            <Link href={e.href} className={`${s.stage} ${e.look}`} aria-label={`${e.name} demosunu aç`}>
              <figure><img src={e.photo} alt="" /><figcaption>{e.caption}</figcaption></figure>
            </Link>
            <div>
              <h3>{e.line}</h3>
              <p>{e.text}</p>
              <Link href={e.href} className={s.plain}>{e.name} demosunu aç</Link>
            </div>
          </article>
        ))}
      </section>

      <section className={s.close}>
        <h2>Kendin yap ya da bize bırak</h2>
        <p>Hazır anlatımlardan birini kendin doldurabilirsin. Tamamen size özel bir tasarım istersen birlikte çalışabiliriz.</p>
        <Link className={s.button} href="/studio">Studio’yu aç</Link>
      </section>
      <footer className={s.footer}>Project Universe, bağımsız bir dijital hediye atölyesi.</footer>
    </main>
  );
}
