'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { UniverseConfig, UniverseMemory } from '@/types/universe';

interface Props { universe: UniverseConfig }
type Style = CSSProperties & { '--rabia-accent': string };

/** A user-gated, desktop-first cosmic → physical journal → birthday finale experience. */
export function RabiaCosmicBookExperience({ universe }: Props) {
  const [scene, setScene] = useState<'intro' | 'book' | 'memories' | 'letter' | 'finale'>('intro');
  const [bookOpen, setBookOpen] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [age, setAge] = useState(24);
  const [palette, setPalette] = useState<'gold' | 'color'>('gold');
  const [fireworks, setFireworks] = useState(0);
  const [selected, setSelected] = useState<UniverseMemory | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const memories = useMemo(() => [...universe.memories].sort((a,b)=>a.sortOrder-b.sortOrder), [universe.memories]);
  const tr = universe.locale === 'tr';
  const style = { '--rabia-accent': universe.theme.accent || '#e8c98d' } as Style;

  useEffect(() => {
    if (scene !== 'intro') window.dispatchEvent(new Event('universe:start'));
  }, [scene]);
  useEffect(() => {
    if (!fireworks || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = palette === 'gold' ? ['#fff0c2','#e9c98c','#fff','#d9b56f'] : ['#ff79b7','#ffd166','#72ddf7','#a78bfa','#8ce99a'];
    const nodes = Array.from({length: Math.min(age, 100)}, (_,i) => i);
    const timers = nodes.map(i => window.setTimeout(() => {
      const el = document.createElement('i'); el.className = 'rb-firework';
      el.style.left = `${12 + ((i * 37) % 76)}%`; el.style.top = `${12 + ((i * 19) % 36)}%`;
      el.style.setProperty('--rb-color', colors[i % colors.length]);
      document.querySelector('.rb-finale')?.appendChild(el);
      window.setTimeout(() => el.remove(), 1500);
    }, i * (age > 60 ? 95 : 135)));
    return () => timers.forEach(window.clearTimeout);
  }, [fireworks, age, palette]);

  const enter = async () => {
    setScene('book');
    if (universe.musicEnabled && universe.musicUrl && audio.current) {
      try { await audio.current.play(); setSoundOn(true); } catch { setSoundOn(false); }
    }
  };
  const toggleSound = async () => {
    if (!audio.current) return;
    if (soundOn) { audio.current.pause(); setSoundOn(false); }
    else { try { await audio.current.play(); setSoundOn(true); } catch { setSoundOn(false); } }
  };

  return <main className={`rabia-cosmic-book rb-scene-${scene}`} style={style} lang={universe.locale}>
    <div className="rb-stars" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div>
    <header className="rb-header"><span>PROJECT <b>UNIVERSE</b></span><div>{scene !== 'intro' && universe.musicUrl ? <button onClick={toggleSound}>{soundOn ? '♫ ' + (tr?'Müziği kapat':'Sound off') : '♫ ' + (tr?'Müziği aç':'Sound on')}</button> : null}</div></header>

    {scene === 'intro' ? <section className="rb-intro">
      <div className="rb-nebula"/><div className="rb-intro-orbit"/><div className="rb-intro-core">✦</div>
      <span className="rb-eyebrow">{universe.introEyebrow || (tr?'SANA ÖZEL BİR EVREN':'A UNIVERSE MADE FOR YOU')}</span>
      <h1>{universe.introLineOne || 'Bazı yıldızlar'}<br/><em>{universe.introLineTwo || 'hep aynı yerde parlar.'}</em></h1>
      <p>{tr?'Bu evrende her yıldızın bir hatırası var.':'Every star in this universe holds a memory.'}</p>
      <button className="rb-primary" onClick={enter}>{universe.enterLabel || (tr?'Evrene Gir':'Enter the universe')} <span>↗</span></button>
      <small>{tr?'Hazır olduğunda başla':'Begin when you are ready'}</small>
    </section> : null}

    {scene === 'book' ? <section className="rb-book-scene">
      <div className="rb-transition-star" aria-hidden="true">✦</div>
      <div className={`rb-book ${bookOpen?'is-open':''}`}>
        <div className="rb-book-spine"/><div className="rb-book-cover">
          <span>✧</span><small>{tr?'BİZİM HİKÂYEMİZ':'OUR STORY'}</small>
          <h2>{universe.title || 'Birlikte yazılan hikâye'}</h2><i>✦</i>
          <p>{universe.meetingDate}</p>
        </div>
        <div className="rb-book-pages"><span>01</span><h2>{universe.meetingCaption || (tr?'Her şeyin başladığı yer':'Where it all began')}</h2><p>{universe.birthdayMessage || (tr?'Bazı hikâyeler bir kez başlar ve her gün güzelleşir. Bu sayfalar, birlikte biriktirdiğimiz anlara küçük bir yolculuk.':'Some stories begin once and grow more beautiful every day. These pages are a little journey through the moments we keep.')}</p><i>✦</i></div>
      </div>
      {!bookOpen ? <button className="rb-primary" onClick={()=>setBookOpen(true)}>{tr?'Kitabı aç':'Open the book'} <span>↗</span></button> : <button className="rb-primary" onClick={()=>setScene('memories')}>{tr?'Sayfaları keşfet':'Turn the page'} <span>↗</span></button>}
    </section> : null}

    {scene === 'memories' ? <section className="rb-memories">
      <div className="rb-section-heading"><span className="rb-eyebrow">{tr?'BİRLİKTE BİRİKTİRDİKLERİMİZ':'THE MOMENTS WE KEEP'}</span><h2>{tr?'Hikâyemizin sayfaları':'Pages of our story'}</h2><p>{tr?'Her fotoğraf bir zaman kapsülü. Her anı, yeniden açılmayı bekleyen bir sayfa.':'Every photograph is a time capsule. Every memory, a page waiting to be opened.'}</p></div>
      <div className="rb-memory-grid">{(memories.length ? memories : [{id:'placeholder-1',date:'[Tarih]',title:'[Anı başlığı]',body:'[Bu alana anının hikâyesini ekle.]',appearAt:0,sortOrder:0},{id:'placeholder-2',date:'[Tarih]',title:'[Bir başka güzel an]',body:'[Fotoğraf ve metin Studio’dan eklenecek.]',appearAt:0,sortOrder:1}] as UniverseMemory[]).map((m,i)=><button className="rb-memory" key={m.id} onClick={()=>setSelected(m)}><div className="rb-memory-photo">{m.photo?<img src={m.photo} alt={m.photoAlt||m.title}/>:<span>✧</span>}</div><small>{m.date || `[${tr?'Tarih':'Date'}]`}</small><h3>{m.title}</h3><p>{m.body}</p><b>{tr?'ANIYI AÇ':'OPEN MEMORY'} ↗</b></button>)}</div>
      <button className="rb-primary" onClick={()=>setScene('letter')}>{tr?'Sonraki sayfa':'Next page'} <span>↗</span></button>
    </section> : null}

    {scene === 'letter' ? <section className="rb-letter-scene"><div className={`rb-letter ${letterOpen?'is-open':''}`}><div className="rb-envelope"><span>✉</span><small>{tr?'SANA':'FOR YOU'}</small><h2>{universe.openingTitle || (tr?'Kalbimden sana':'From my heart to you')}</h2><i>✦</i></div><div className="rb-letter-paper"><span>{tr?'Sevgili Rabia,':'Dear Rabia,'}</span><p>{universe.birthdayLetter || (tr?'[Buraya mektubunu yaz. Bu metni daha sonra Studio’dan değiştirebilirsin.]':'[Add your personal letter here in Studio.]')}</p><b>{tr?'Sevgiyle…':'With love…'}</b></div></div>
      {!letterOpen ? <button className="rb-primary" onClick={()=>{setLetterOpen(true);window.dispatchEvent(new Event('universe:letter-opened'));}}>{tr?'Mektubu aç':'Open the letter'} <span>✉</span></button> : <button className="rb-primary" onClick={()=>setScene('finale')}>{tr?'Son sayfaya geç':'Turn to the final page'} <span>↗</span></button>}</section> : null}

    {scene === 'finale' ? <section className="rb-finale"><div className="rb-name-stars">{universe.personTwoLabel || 'Rabia'}</div><span className="rb-eyebrow">{tr?'BUGÜN SENİN GÜNÜN':'TODAY IS YOUR DAY'}</span><h1>{tr?'İyi ki doğdun,':'Happy birthday,'}<br/><em>{universe.personTwoLabel || 'Rabia'}.</em></h1><p>{universe.birthdayMessage || (tr?'Yeni yaşın, kalbin kadar güzel anılarla dolsun.':'May this new year be filled with memories as beautiful as your heart.')}</p>
      <div className="rb-firework-controls"><label>{tr?'Yaş':'Age'} <select value={age} onChange={e=>setAge(Number(e.target.value))}>{Array.from({length:100},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label><label>{tr?'Renk':'Colors'} <select value={palette} onChange={e=>setPalette(e.target.value as 'gold'|'color')}><option value="gold">{tr?'Altın':'Gold'}</option><option value="color">{tr?'Renkli':'Colorful'}</option></select></label><button onClick={()=>setFireworks(n=>n+1)}>{tr?'Havai fişekleri başlat':'Launch fireworks'} ✦</button></div>
      <button className="rb-text-button" onClick={()=>{setScene('intro');setBookOpen(false);setLetterOpen(false);}}>{tr?'Başa dön':'Start again'} ↺</button></section> : null}

    {selected ? <div className="rb-modal" role="dialog" aria-modal="true"><button onClick={()=>setSelected(null)}>×</button>{selected.photo?<img src={selected.photo} alt={selected.photoAlt||selected.title}/>:null}<small>{selected.date}</small><h2>{selected.title}</h2><p>{selected.body}</p></div>:null}
    {universe.musicUrl ? <audio ref={audio} src={universe.musicUrl} loop preload="none"/>:null}
  </main>;
}
