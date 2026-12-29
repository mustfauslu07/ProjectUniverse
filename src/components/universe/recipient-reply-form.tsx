'use client';

import { useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';

type Props = { slug: string; prompt: string; locale: 'tr' | 'en'; playfulSubmit?: boolean };

const PRANK_OFFSETS = [
  { x: -92, y: -14 },
  { x: 108, y: 18 },
  { x: -154, y: 28 },
  { x: 148, y: -26 },
  { x: -58, y: 34 },
  { x: 76, y: -38 },
  { x: -176, y: -8 },
  { x: 172, y: 12 },
  { x: -124, y: -32 },
  { x: 132, y: 30 },
  { x: -82, y: 8 },
  { x: 96, y: -18 },
] as const;

export function RecipientReplyForm({ slug, prompt, locale, playfulSubmit = false }: Props) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [prankStep, setPrankStep] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const tr = locale === 'tr';
  const prankOffset = prankStep < PRANK_OFFSETS.length ? PRANK_OFFSETS[prankStep] : { x: 0, y: 0 };

  const dodgeSendButton = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!playfulSubmit || event.pointerType !== 'mouse') return;
    setPrankStep((current) => Math.min(current + 1, PRANK_OFFSETS.length));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!message.trim() && !file) { setError(playfulSubmit ? (tr ? 'Bana bir şeyler yaz. ♥' : 'Write me a little something. ♥') : (tr ? 'Bir mesaj yaz veya fotoğraf/ses kaydı ekle.' : 'Write a message or attach a photo/voice note.')); return; }
    setBusy(true); setError('');
    try {
      const body = new FormData();
      body.set('senderName', playfulSubmit ? 'Rabia' : name.trim());
      body.set('message', message.trim());
      if (file) body.set('attachment', file);
      const response = await fetch(`/api/universe-replies/${encodeURIComponent(slug)}`, { method: 'POST', body, cache: 'no-store' });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) { setError(result.error || (tr ? 'Mesaj gönderilemedi.' : 'Your reply could not be sent.')); return; }
      setSent(true); setName(''); setMessage(''); setFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch { setError(tr ? 'Bağlantı kurulamadı. Tekrar dene.' : 'Connection failed. Please try again.'); }
    finally { setBusy(false); }
  };

  if (sent) return <section className={`pu-recipient-reply pu-reply-success${playfulSubmit ? ' pu-reply-prank-success' : ''}`}><span>✦</span><h3>{playfulSubmit && tr ? 'Cevabın bana ulaştı, canım. ♥' : tr ? 'Mesajın sahibine ulaştı.' : 'Your message has been delivered.'}</h3><p>{playfulSubmit && tr ? 'Okumak için sabırsızlanıyorum.' : tr ? 'Bu evrene bıraktığın iz için teşekkürler.' : 'Thank you for leaving a little trace in this universe.'}</p><button type="button" onClick={() => setSent(false)}>{tr ? 'Bir mesaj daha bırak' : 'Leave another reply'}</button></section>;

  return (
    <section className={`pu-recipient-reply${playfulSubmit ? ' pu-reply-prank' : ''}`}>
      <span className="eyebrow">{playfulSubmit && tr ? 'SON BİR ŞEY SORACAĞIM' : tr ? 'BU EVRENE BİR CEVAP BIRAK' : 'LEAVE A REPLY TO THIS UNIVERSE'}</span>
      <h3>{prompt || (tr ? 'Bu küçük evren sende nasıl bir his bıraktı?' : 'How did this little universe make you feel?')}</h3>
      <form onSubmit={submit}>
        {playfulSubmit ? (
          <label className="pu-reply-prank-message">{tr ? 'Bana içinden geçenleri yaz' : 'Tell me what you think'}<textarea value={message} maxLength={2000} rows={4} onChange={(event) => setMessage(event.target.value)} placeholder={tr ? 'Güzelce anlat, merak ediyorum…' : 'Tell me honestly…'} /></label>
        ) : (
          <>
            <label>{tr ? 'Adın (isteğe bağlı)' : 'Your name (optional)'}<input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} /></label>
            <label>{tr ? 'Mesajın' : 'Your message'}<textarea value={message} maxLength={2000} rows={4} onChange={(event) => setMessage(event.target.value)} placeholder={tr ? 'İçinden geçenleri yaz…' : 'Write what is on your mind…'} /></label>
            <label className="pu-reply-upload">{tr ? 'Fotoğraf veya ses kaydı ekle (isteğe bağlı)' : 'Attach a photo or voice note (optional)'}<input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,audio/mpeg,audio/mp4,audio/ogg,audio/webm,audio/wav" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><small>{file ? file.name : (tr ? 'JPG, PNG, WebP veya ses dosyası · en fazla 8 MB' : 'JPG, PNG, WebP or audio · up to 8 MB')}</small></label>
          </>
        )}
        {playfulSubmit ? (
          <div className="pu-reply-prank-zone">
            <button
              type="submit"
              disabled={busy}
              onPointerEnter={dodgeSendButton}
              onFocus={() => setPrankStep(PRANK_OFFSETS.length)}
              onTouchStart={() => setPrankStep(PRANK_OFFSETS.length)}
              style={{ transform: `translate(${prankOffset.x}px, ${prankOffset.y}px)` }}
            >
              {busy ? (tr ? 'Gönderiliyor…' : 'Sending…') : prankStep >= PRANK_OFFSETS.length ? (tr ? 'Tamam, yakaladın! Gönder ♥' : 'You got me! Send ♥') : (tr ? 'Gönder' : 'Send')}
            </button>
          </div>
        ) : (
          <button type="submit" disabled={busy}>{busy ? (tr ? 'Gönderiliyor…' : 'Sending…') : (tr ? 'Cevabımı gönder' : 'Send my reply')}</button>
        )}
      </form>
      {error ? <p className="pu-opening-error" role="alert">{error}</p> : null}
      {!playfulSubmit ? <small className="pu-reply-privacy">{tr ? 'Yanıtın yalnızca hediyeyi hazırlayan hesap sahibine gönderilir.' : 'Your reply is sent privately to the gift creator.'}</small> : null}
    </section>
  );
}
