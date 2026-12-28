"use client";

import { useEffect, useState, type ReactNode } from "react";
import Sky from "./sky";
import "./effects.css";

type Scene = "intro" | "story" | "memories" | "letter" | "final";

const stars = Array.from({ length: 28 }, (_, index) => ({
  left: (index * 37 + 11) % 100,
  top: (index * 61 + 7) % 100,
  delay: (index % 9) * -0.7,
  size: index % 7 === 0 ? 3 : index % 3 === 0 ? 2 : 1,
}));

type Memory = { date: string; title: string; note: string; photo: string };
const defaults = {
  "topNote": "MUSTAFA'DAN RABİA'YA · 30 ARALIK",
  "lead": "Bugün senin günün. Bu tarih, bizim hikâyemizin de başlangıcı.",
  "bdayNote": "İyi ki doğdun.",
  "annivNote": "İyi ki yollarımız kesişmiş.",
  "storyLead": "Takvimde aynı güne sığan iki güzel şey var: senin dünyaya gelişin ve bizim hikâyemizin başlaması.",
  "card1Title": "İyi ki doğdun, Rabia.",
  "card1Text": "Yeni yaşın sana kalbin kadar güzel günler getirsin.",
  "card2Title": "İyi ki biz olmuşuz.",
  "card2Text": "Her 30 Aralık, benim için artık iki kat özel.",
  "finalText": "İyi ki bu dünyaya geldin. İyi ki 30 Aralık'ta bizim hikâyemiz başladı. Nice güzel yıllarımıza, el ele.",
  "sign": "Seni çok seven, Mustafa.",
  "letter": "İyi ki doğdun.\n\nSana söylemek istediğim çok şey var ama en doğrusu şu: hayatımda olman her şeyi güzelleştiriyor. Gülüşünü, sesini, yanında kendim olabilmeyi seviyorum.\n\nYeni yaşın sana huzur, neşe ve dilediğin her şeyi getirsin. Ben de o yolda hep yanında olmak istiyorum.",
  "memories": [
    {
      "date": "İlk sayfa",
      "title": "Hikâyemizin başladığı gün",
      "note": "O günü anlatan birkaç cümle.",
      "photo": ""
    },
    {
      "date": "Güzel bir anı",
      "title": "Birlikte güldüğümüz o an",
      "note": "Birlikte yaşadığınız özel bir anı.",
      "photo": ""
    },
    {
      "date": "Küçük şeyler",
      "title": "En sevdiğim ayrıntılar",
      "note": "Küçük bir not ya da içeriden bir şaka.",
      "photo": ""
    },
    {
      "date": "Bugüne",
      "title": "Daha yazılacak çok şey var",
      "note": "Hikâyemizin devamı için.",
      "photo": ""
    }
  ]
};
export type Content = typeof defaults;
type TextKey = Exclude<keyof Content, "memories">;
const blank: Memory = { date: "Yeni anı", title: "Başlık", note: "Birkaç cümle yaz.", photo: "" };

export default function RabiaExperience({ saved, edit }: { saved: Partial<Content> | null; edit: boolean }) {
  const [content, setContent] = useState<Content>({ ...defaults, ...saved });
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scene, setScene] = useState<Scene>("intro");
  const [memoryIndex, setMemoryIndex] = useState(0);
  const [letterOpen, setLetterOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(0);

  const { memories } = content;
  const memory = memories[memoryIndex] ?? memories[0];
  const open = edit || letterOpen;
  const Letter = edit ? "div" : "button";

  const field = (id: string, value: string, save: (v: string) => void): ReactNode =>
    edit ? <span key={id} className="editable" contentEditable="plaintext-only" suppressContentEditableWarning onBlur={(e) => save(e.currentTarget.innerText)}>{value}</span> : value;
  const t = (k: TextKey) => field(k, content[k], (v) => setContent((c) => ({ ...c, [k]: v })));
  const patch = (i: number, p: Partial<Memory>) =>
    setContent((c) => ({ ...c, memories: c.memories.map((x, n) => (n === i ? { ...x, ...p } : x)) }));
  const m = (k: "date" | "title" | "note") => field(`${memoryIndex}-${memories.length}-${k}`, memory[k], (v) => patch(memoryIndex, { [k]: v }));

  const upload = async (file?: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setStatus("Yalnızca JPG, PNG veya WEBP fotoğrafı seçebilirsin.");
      return;
    }
    if (file.size > 10_000_000) {
      setStatus("Fotoğraf 10 MB sınırını aşıyor.");
      return;
    }

    const i = memoryIndex;
    setUploading(true);
    setStatus("Fotoğraf yükleniyor…");
    try {
      const res = await fetch("/api/rabia", {
        method: "POST",
        headers: { "content-type": file.type },
        body: file,
      });
      if (!res.ok) {
        setStatus("Fotoğraf yüklenemedi. Sunucu yanıtını kontrol et.");
        return;
      }
      const result = (await res.json()) as { url?: string };
      if (!result.url) {
        setStatus("Sunucudan fotoğraf adresi alınamadı.");
        return;
      }
      patch(i, { photo: result.url });
      setStatus("Fotoğraf eklendi. Kalıcı olması için Kaydet'e bas.");
    } catch {
      setStatus("Bağlantı hatası: fotoğraf yüklenemedi.");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (saving || uploading) return;
    setSaving(true);
    setStatus("Değişiklikler kaydediliyor…");
    try {
      const res = await fetch("/api/rabia", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(content),
      });
      setStatus(res.ok ? "Kaydedildi." : "Kaydedilemedi. Sunucu yanıtını kontrol et.");
    } catch {
      setStatus("Bağlantı hatası: değişiklikler kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  const [left, setLeft] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      if (now.getMonth() === 11 && now.getDate() === 30) return setLeft("Bugün o gün ✦");
      const d = new Date(now.getFullYear(), 11, 30);
      if (now > d) d.setFullYear(d.getFullYear() + 1);
      const s = Math.floor((d.getTime() - now.getTime()) / 1000);
      setLeft(`${Math.floor(s / 86400)} gün ${Math.floor(s / 3600) % 24} saat ${Math.floor(s / 60) % 60} dk ${s % 60} sn kaldı`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const go = (next: Scene) => {
    setScene(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className={`rabia-page scene-${scene}`}>
      <div className="rabia-stars" aria-hidden="true">
        {stars.map((star, index) => (
          <i key={index} style={{ left: `${star.left}%`, top: `${star.top}%`, animationDelay: `${star.delay}s`, width: star.size, height: star.size }} />
        ))}
      </div>
      <div className="rabia-glow glow-one" aria-hidden="true" />
      <div className="rabia-glow glow-two" aria-hidden="true" />

      {edit && <div className="edit-bar">
        <button onClick={save} disabled={saving || uploading}>{saving ? "Kaydediliyor…" : "Kaydet"}</button>
        <a href="/rabia">Önizle</a>
        <span role="status">{status || "Yazıya tıklayıp değiştir"}</span>
      </div>}

      <Sky show={celebrate} />

      <header className="rabia-topbar">
        <a className="rabia-mark" href="/"><span>✦</span> PROJECT UNIVERSE</a>
        <span className="rabia-top-note">{t("topNote")}</span>
      </header>

      {scene === "intro" && (
        <section className="rabia-intro">
          <div className="intro-orbit orbit-a" />
          <p className="rabia-eyebrow">BİR TARİH, İKİ GÜZEL SEBEP</p>
          <h1>Bir tarih.<br /><em>İki güzel başlangıç.</em></h1>
          <p className="rabia-lead">{t("lead")}</p>
          <div className="intro-date">30 <span>ARALIK</span></div>
          <p className="intro-footnote">{left}</p>
          <div className="intro-reasons">
            <div><span>♡</span><b>Senin doğum günün</b><small>{t("bdayNote")}</small></div>
            <i />
            <div><span>✧</span><b>Bizim yıl dönümümüz</b><small>{t("annivNote")}</small></div>
          </div>
          <button className="rabia-button primary" onClick={() => go("story")}>EVRENE GİR <span>↗</span></button>
          <p className="intro-footnote">Sadece sana, bizim hikâyemize.</p>
        </section>
      )}

      {scene === "story" && (
        <section className="rabia-story scene-panel">
          <p className="rabia-eyebrow">HER ŞEYİN BAŞLADIĞI TARİH</p>
          <div className="story-date">30<span>·</span>12</div>
          <h1>Bir gün doğdun.<br /><em>Bir gün biz olduk.</em></h1>
          <p className="rabia-lead story-lead">{t("storyLead")}</p>
          <div className="story-divider"><span>✦</span></div>
          <div className="story-two-cards">
            <article><span className="card-symbol">✧</span><small>BUGÜNÜN KUTLAMASI</small><h2>{t("card1Title")}</h2><p>{t("card1Text")}</p></article>
            <article><span className="card-symbol">♡</span><small>BİZİM HİKÂYEMİZ</small><h2>{t("card2Title")}</h2><p>{t("card2Text")}</p></article>
          </div>
          <button className="rabia-button primary" onClick={() => go("memories")}>ANILARIMIZA BAK <span>↓</span></button>
        </section>
      )}

      {scene === "memories" && (
        <section className="rabia-memories scene-panel">
          <p className="rabia-eyebrow">BİZİM KÜÇÜK ZAMAN KAPSÜLÜMÜZ</p>
          <h1>Biriktirdiğimiz<br /><em>güzel anlar.</em></h1>
          <p className="rabia-lead">Her fotoğrafın arkasında kocaman bir hikâye var.</p>
          <div className="memory-book">
            <div className="memory-photo-placeholder">
              {memory.photo ? <img src={memory.photo} alt={memory.title} /> : <><span className="photo-spark">✦</span><small>{edit ? "Henüz fotoğraf yok" : "Bu anın fotoğrafı kalbimizde"}</small></>}
              {edit && <label className="photo-pick">{uploading ? "Yükleniyor…" : "Fotoğraf seç"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || saving} onChange={(e) => { upload(e.target.files?.[0]); e.currentTarget.value = ""; }} /></label>}
            </div>
            <div className="memory-copy">
              <span className="memory-date">{m("date")}</span>
              <h2>{m("title")}</h2>
              <p>{m("note")}</p>
              <div className="memory-controls">
                <button aria-label="Önceki anı" onClick={() => setMemoryIndex((memoryIndex + memories.length - 1) % memories.length)}>←</button>
                <span>{String(memoryIndex + 1).padStart(2, "0")} / {String(memories.length).padStart(2, "0")}</span>
                <button aria-label="Sonraki anı" onClick={() => setMemoryIndex((memoryIndex + 1) % memories.length)}>→</button>
              </div>
            </div>
          </div>
          {edit && <div className="edit-row">
            <button className="rabia-button" onClick={() => { setContent({ ...content, memories: [...memories, blank] }); setMemoryIndex(memories.length); }}>Anı ekle</button>
            {memories.length > 1 && <button className="rabia-button" onClick={() => { setContent({ ...content, memories: memories.filter((_, i) => i !== memoryIndex) }); setMemoryIndex(0); }}>Bu anıyı sil</button>}
          </div>}
          <div className="memory-dots">{memories.map((memory, index) => <button key={index} aria-label={`${index + 1}. anı`} className={index === memoryIndex ? "active" : ""} onClick={() => setMemoryIndex(index)} />)}</div>
          <button className="rabia-button primary" onClick={() => go("letter")}>SANA BİR MEKTUBUM VAR <span>✉</span></button>
        </section>
      )}

      {scene === "letter" && (
        <section className="rabia-letter-scene scene-panel">
          <p className="rabia-eyebrow">BU SAYFAYI YAZARKEN AKLIMDA SEN VARDIN</p>
          <h1>Sana, <em>kalbimden.</em></h1>
          <p className="rabia-lead">Bazı cümleleri yüzüne söylemek kolay, bazılarını yazmak daha güzel.</p>
          <Letter className={`letter-card ${open ? "is-open" : ""}`} onClick={edit ? undefined : () => setLetterOpen(!letterOpen)} aria-expanded={open}>
            <span className="letter-seal">M <i>♡</i> R</span>
            {!open ? <><span className="letter-to">RABİA'YA</span><strong>Bir mektup</strong><small>AÇMAK İÇİN DOKUN</small><span className="letter-open-icon">✧</span></> : <div className="letter-inside"><span>CANIM RABİA,</span><p>{t("letter")}</p><small>Sevgiyle, Mustafa</small></div>}
          </Letter>
          <button className="rabia-button primary" onClick={() => go("final")}>SON BİR SÜRPRİZ <span>✦</span></button>
        </section>
      )}

      {scene === "final" && (
        <section className="rabia-final scene-panel">
          <div className="final-heart">♡</div>
          <p className="rabia-eyebrow">BUGÜN VE HER ZAMAN</p>
          <h1>İyi ki doğdun<br /><em>Rabia.</em></h1>
          <p className="rabia-lead">{t("finalText")}</p>
          <div className="final-date-lockup"><span>30 ARALIK</span><i>✦</i><span>DOĞUM GÜNÜN & BİZİM YIL DÖNÜMÜMÜZ</span></div>
          <button className={`cake ${celebrate ? "out" : ""}`} onClick={() => setCelebrate(celebrate + 1)}>
            <span className="flame" /><span className="wick" /><span className="tier" /><span className="tier wide" /><span className="plate" />
            {celebrate ? "Dileğin gökyüzünde. Bir daha dokun ✦" : "Bir dilek tut, sonra muma dokun"}
          </button>
          <p className="final-sign">{t("sign")}</p>
          <button className="replay-link" onClick={() => { setMemoryIndex(0); setLetterOpen(false); setCelebrate(0); go("intro"); }}>HİKÂYEMİZİ YENİDEN YAŞA ↺</button>
        </section>
      )}

      {scene !== "intro" && (
        <nav className="rabia-progress" aria-label="Hikâye bölümleri">
          {(["story", "memories", "letter", "final"] as Scene[]).map((step, index) => (
            <button key={step} className={scene === step ? "active" : ""} onClick={() => go(step)} aria-label={["Hikâye", "Anılar", "Mektup", "Final"][index]}><i /></button>
          ))}
        </nav>
      )}

      <footer className="rabia-footer">MUSTAFA’DAN RABİA’YA · 30 ARALIK</footer>

      <style jsx global>{`
        .edit-bar{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:20;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;width:max-content;max-width:94vw;padding:10px 14px;background:#211d30;border:1px solid #e7c98c;font-size:12px}.edit-bar input,.edit-bar button{padding:8px;font:inherit}.edit-bar a{color:#e7c98c}
        .editable{outline:1px dashed rgba(190,140,70,.7);outline-offset:3px;cursor:text;white-space:pre-wrap;min-width:2ch;display:inline-block}.letter-inside p{white-space:pre-wrap}.edit-row{display:flex;gap:10px;margin-bottom:16px}
        .memory-photo-placeholder{overflow:hidden}.memory-photo-placeholder img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.photo-pick{position:absolute;bottom:14px;padding:8px 12px;background:#0a0b17;font-size:11px;cursor:pointer}.photo-pick input{display:none}
        .rabia-page{--r-gold:#e7c98c;--r-cream:#f4eee4;--r-muted:#aaa3a0;position:relative;isolation:isolate;min-height:100svh;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#191629 0%,#0a0b17 46%,#05060c 100%);color:var(--r-cream);font-family:'DM Sans',sans-serif;padding:0 26px 70px}
        .rabia-page *{box-sizing:border-box}.rabia-stars{position:fixed;inset:0;z-index:-1;pointer-events:none}.rabia-stars i{position:absolute;border-radius:50%;background:#f5e9d0;box-shadow:0 0 9px #e7c98c;opacity:.65;animation:rabiaTwinkle 4s ease-in-out infinite alternate}.rabia-glow{position:fixed;z-index:-1;width:480px;height:480px;border-radius:50%;filter:blur(100px);opacity:.13;pointer-events:none}.glow-one{background:#9b6b9d;top:-230px;left:-180px}.glow-two{background:#bd985a;right:-250px;bottom:-260px}@keyframes rabiaTwinkle{from{opacity:.18;transform:scale(.7)}to{opacity:.9;transform:scale(1.25)}}
        .rabia-topbar{height:76px;max-width:1180px;margin:auto;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(231,201,140,.13);position:relative;z-index:2}.rabia-mark{font-size:10px;letter-spacing:.2em;color:#c9c0b5}.rabia-mark span{color:var(--r-gold);margin-right:9px}.rabia-top-note{font-size:8px;letter-spacing:.2em;color:#817b82}
        .rabia-intro{min-height:calc(100svh - 146px);max-width:950px;margin:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;position:relative;padding:54px 0 72px}.rabia-eyebrow{font-size:9px;letter-spacing:.32em;color:var(--r-gold);margin:0 0 25px;text-transform:uppercase}.rabia-intro h1,.scene-panel h1{font:300 clamp(58px,9vw,112px)/.88 'Cormorant Garamond',serif;letter-spacing:-.035em;margin:0;color:#f5eee4}.rabia-intro h1 em,.scene-panel h1 em{font-weight:300;color:var(--r-gold)}.rabia-lead{max-width:530px;color:#bcb4b0;font:300 15px/1.9 'DM Sans',sans-serif;margin:24px auto 0}.intro-date{font:300 43px 'Cormorant Garamond',serif;color:var(--r-gold);letter-spacing:.13em;margin-top:30px}.intro-date span{font:9px 'DM Sans',sans-serif;letter-spacing:.32em;margin-left:8px}.intro-reasons{display:flex;align-items:center;gap:42px;margin:27px 0 33px}.intro-reasons div{display:grid;gap:7px}.intro-reasons div>span{font-size:20px;color:var(--r-gold)}.intro-reasons b{font:500 17px 'Cormorant Garamond',serif}.intro-reasons small{font-size:10px;color:#8f8990}.intro-reasons>i{height:46px;width:1px;background:linear-gradient(transparent,rgba(231,201,140,.55),transparent)}.rabia-button{border:1px solid rgba(231,201,140,.55);padding:15px 23px;background:rgba(231,201,140,.08);color:#f2dfbd;font-size:9px;letter-spacing:.2em;transition:.3s;cursor:pointer}.rabia-button span{margin-left:22px;font-size:14px}.rabia-button:hover{background:rgba(231,201,140,.17);box-shadow:0 0 35px rgba(231,201,140,.13);transform:translateY(-2px)}.intro-footnote{font-size:9px;letter-spacing:.15em;color:#77717b;margin-top:17px}.intro-orbit{position:absolute;border:1px solid rgba(231,201,140,.1);border-radius:50%;width:min(65vw,650px);aspect-ratio:1;pointer-events:none}.orbit-b{width:min(49vw,490px);border-color:rgba(231,201,140,.07)}.intro-center-star{position:absolute;top:16%;color:var(--r-gold);font-size:20px;text-shadow:0 0 28px #e7c98c;animation:rabiaTwinkle 3s infinite alternate}
        .scene-panel{max-width:1050px;min-height:calc(100svh - 160px);margin:auto;padding:90px 0 70px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}.story-date{font:300 clamp(65px,10vw,108px)/1 'Cormorant Garamond',serif;color:var(--r-gold);letter-spacing:.08em;margin:-5px 0 25px}.story-date span{font-size:.55em;padding:0 12px;color:#82758b}.story-lead{max-width:590px}.story-divider{margin:38px auto;color:var(--r-gold);font-size:17px;display:flex;align-items:center;gap:20px}.story-divider:before,.story-divider:after{content:'';height:1px;width:90px;background:linear-gradient(90deg,transparent,rgba(231,201,140,.5))}.story-divider:after{transform:rotate(180deg)}.story-two-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;width:min(100%,730px);margin:0 auto 35px}.story-two-cards article{padding:27px 24px;border:1px solid rgba(231,201,140,.17);background:linear-gradient(145deg,rgba(255,255,255,.045),rgba(255,255,255,.012));text-align:left;min-height:175px}.card-symbol{color:var(--r-gold);font-size:21px}.story-two-cards small{display:block;font-size:8px;letter-spacing:.2em;color:#9c8b72;margin-top:17px}.story-two-cards h2{font:500 26px 'Cormorant Garamond',serif;margin:8px 0}.story-two-cards p{font-size:11px;line-height:1.7;color:#a8a0a0;margin:0}
        .rabia-memories{max-width:1000px}.rabia-memories h1{font-size:clamp(54px,7vw,82px)}.memory-book{width:min(100%,790px);margin:38px auto 16px;display:grid;grid-template-columns:1.02fr .98fr;text-align:left;background:linear-gradient(130deg,rgba(247,236,216,.07),rgba(255,255,255,.018));border:1px solid rgba(231,201,140,.22);box-shadow:0 30px 90px rgba(0,0,0,.25);padding:17px;gap:25px}.memory-photo-placeholder{min-height:330px;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;background:radial-gradient(ellipse at 50% 40%,rgba(174,139,102,.2),transparent 60%),linear-gradient(145deg,#292333,#12131d);border:1px solid rgba(231,201,140,.2);color:#d5c3a1}.memory-photo-placeholder strong{font:300 72px 'Cormorant Garamond',serif;opacity:.7}.memory-photo-placeholder small{font-size:8px;letter-spacing:.22em;color:#a99d8e}.photo-spark{font-size:18px}.photo-frame-corner{position:absolute;inset:12px;border:1px solid rgba(231,201,140,.2);pointer-events:none}.memory-copy{padding:35px 23px 20px 0;display:flex;flex-direction:column;align-items:flex-start}.memory-date{font-size:8px;letter-spacing:.25em;color:var(--r-gold)}.memory-copy h2{font:500 37px/1.05 'Cormorant Garamond',serif;margin:17px 0}.memory-copy p{font-size:12px;line-height:1.9;color:#aaa2a0}.memory-controls{display:flex;align-items:center;gap:18px;margin-top:auto;padding-top:25px}.memory-controls button{width:37px;height:37px;border-radius:50%;border:1px solid rgba(231,201,140,.35);background:transparent;color:var(--r-gold);font-size:17px}.memory-controls span{font-size:9px;letter-spacing:.16em;color:#8f8990}.memory-dots{display:flex;gap:8px;margin:0 auto 28px}.memory-dots button{width:5px;height:5px;border:0;border-radius:50%;background:#625b64;padding:0}.memory-dots button.active{background:var(--r-gold);box-shadow:0 0 9px var(--r-gold)}
        .rabia-letter-scene h1{font-size:clamp(58px,8vw,90px)}.letter-card{width:min(100%,480px);min-height:290px;margin:40px auto 32px;padding:36px 28px;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;border:1px solid rgba(231,201,140,.4);background:linear-gradient(145deg,#e8dcc5,#c9b895);color:#332a2b;box-shadow:0 24px 80px rgba(0,0,0,.3);cursor:pointer;transition:transform .6s,background .5s}.letter-card:hover{transform:translateY(-5px) rotate(-.5deg)}.letter-seal{position:absolute;top:17px;right:20px;font:500 13px 'Cormorant Garamond',serif;color:#79624e}.letter-seal i{color:#9d5962;font-style:normal;margin:0 3px}.letter-to{font-size:9px;letter-spacing:.3em;color:#7a6858}.letter-card>strong{font:500 44px 'Cormorant Garamond',serif}.letter-card>small{font-size:8px;letter-spacing:.2em;color:#8a7766}.letter-open-icon{font-size:19px;color:#9b7a54}.letter-inside{max-width:360px;text-align:left;padding:24px 4px;color:#443735}.letter-inside>span{font-size:10px;letter-spacing:.2em}.letter-inside p{font:400 19px/1.65 'Cormorant Garamond',serif;margin:22px 0}.letter-inside small{font:italic 15px 'Cormorant Garamond',serif}
        .rabia-final{min-height:calc(100svh - 150px)}.final-heart{font-size:39px;color:#d7ae9b;text-shadow:0 0 40px rgba(231,201,140,.4);margin-bottom:20px;animation:heartPulse 2.2s ease-in-out infinite}@keyframes heartPulse{50%{transform:scale(1.15)}}.rabia-final h1{font-size:clamp(70px,11vw,132px)}.rabia-final .rabia-lead{max-width:600px}.final-date-lockup{display:flex;align-items:center;gap:15px;margin:34px 0;color:#c7b38e}.final-date-lockup span{font-size:8px;letter-spacing:.2em}.final-date-lockup i{font-style:normal;color:var(--r-gold)}.final-sign{font:italic 21px 'Cormorant Garamond',serif;color:#d8c7aa;margin:30px 0 12px}.replay-link{border:0;background:none;color:#827b83;font-size:8px;letter-spacing:.18em;padding:12px;cursor:pointer}.firework-field{display:flex;gap:22px;margin:20px 0 0;color:var(--r-gold);font-size:24px;text-shadow:0 0 18px #e7c98c}.firework-field span{animation:fireworkPop .8s ease-out both}.firework-field span:nth-child(2n){animation-delay:.2s;color:#e8aeb8}.firework-field span:nth-child(3n){animation-delay:.35s;color:#b7c7e8}@keyframes fireworkPop{0%{transform:scale(.1);opacity:0}55%{transform:scale(1.7);opacity:1}100%{transform:scale(1);opacity:.8}}
        .rabia-progress{position:fixed;right:25px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:12px;z-index:5}.rabia-progress button{width:17px;height:17px;border:1px solid rgba(231,201,140,.3);border-radius:50%;background:transparent;display:grid;place-items:center;cursor:pointer}.rabia-progress button i{width:4px;height:4px;border-radius:50%;background:#766b72}.rabia-progress button.active{border-color:var(--r-gold)}.rabia-progress button.active i{background:var(--r-gold);box-shadow:0 0 8px var(--r-gold)}.rabia-footer{position:relative;text-align:center;margin:0 auto;color:#6f6872;font-size:8px;letter-spacing:.24em}.rabia-footer span{color:#ad956d;margin-left:8px}
        @media(max-width:700px){.rabia-page{padding:0 19px 35px}.rabia-topbar{height:62px}.rabia-mark{font-size:8px}.rabia-top-note{font-size:7px;letter-spacing:.1em}.rabia-intro{min-height:calc(100svh - 125px);padding:45px 0}.rabia-intro h1{font-size:clamp(58px,14vw,84px)}.intro-reasons{gap:17px}.intro-reasons b{font-size:14px}.intro-reasons small{font-size:9px}.intro-orbit{width:95vw}.orbit-b{width:74vw}.scene-panel{min-height:calc(100svh - 130px);padding:65px 0 50px}.scene-panel h1{font-size:clamp(53px,12vw,76px)}.story-two-cards{grid-template-columns:1fr;gap:10px}.story-two-cards article{min-height:0;padding:20px}.story-two-cards small{margin-top:10px}.memory-book{grid-template-columns:1fr;gap:12px;padding:12px;margin-top:25px}.memory-photo-placeholder{min-height:235px}.memory-copy{padding:18px 12px 15px}.memory-copy h2{font-size:31px;margin:10px 0}.memory-controls{margin-top:18px}.rabia-progress{right:8px;gap:8px}.rabia-progress button{width:14px;height:14px}.letter-card{min-height:250px}.final-date-lockup{flex-direction:column;gap:8px}.rabia-final h1{font-size:clamp(66px,15vw,100px)}}
        @media(prefers-reduced-motion:reduce){.rabia-page *{animation:none!important;scroll-behavior:auto!important;transition:none!important}}
      `}</style>
    </main>
  );
}
