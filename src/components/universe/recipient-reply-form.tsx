'use client';

import { useRef, useState, type FormEvent } from 'react';

type Props = { slug: string; prompt: string; locale: 'tr' | 'en' };

export function RecipientReplyForm({ slug, prompt, locale }: Props) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const tr = locale === 'tr';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!message.trim() && !file) { setError(tr ? 'Bir mesaj yaz veya fotoğraf/ses kaydı ekle.' : 'Write a message or attach a photo/voice note.'); return; }
    setBusy(true); setError('');
    try {
      const body = new FormData();
      body.set('senderName', name.trim());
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

  if (sent) return <section className="pu-recipient-reply pu-reply-success"><span>✦</span><h3>{tr ? 'Mesajın sahibine ulaştı.' : 'Your message has been delivered.'}</h3><p>{tr ? 'Bu evrene bıraktığın iz için teşekkürler.' : 'Thank you for leaving a little trace in this universe.'}</p><button type="button" onClick={() => setSent(false)}>{tr ? 'Bir mesaj daha bırak' : 'Leave another reply'}</button></section>;

  return (
    <section className="pu-recipient-reply">
      <span className="eyebrow">{tr ? 'BU EVRENE BİR CEVAP BIRAK' : 'LEAVE A REPLY TO THIS UNIVERSE'}</span>
      <h3>{prompt || (tr ? 'Bu küçük evren sende nasıl bir his bıraktı?' : 'How did this little universe make you feel?')}</h3>
      <form onSubmit={submit}>
        <label>{tr ? 'Adın (isteğe bağlı)' : 'Your name (optional)'}<input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} /></label>
        <label>{tr ? 'Mesajın' : 'Your message'}<textarea value={message} maxLength={2000} rows={4} onChange={(event) => setMessage(event.target.value)} placeholder={tr ? 'İçinden geçenleri yaz…' : 'Write what is on your mind…'} /></label>
        <label className="pu-reply-upload">{tr ? 'Fotoğraf veya ses kaydı ekle (isteğe bağlı)' : 'Attach a photo or voice note (optional)'}<input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,audio/mpeg,audio/mp4,audio/ogg,audio/webm,audio/wav" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><small>{file ? file.name : (tr ? 'JPG, PNG, WebP veya ses dosyası · en fazla 8 MB' : 'JPG, PNG, WebP or audio · up to 8 MB')}</small></label>
        <button type="submit" disabled={busy}>{busy ? (tr ? 'Gönderiliyor…' : 'Sending…') : (tr ? 'Cevabımı gönder' : 'Send my reply')}</button>
      </form>
      {error ? <p className="pu-opening-error" role="alert">{error}</p> : null}
      <small className="pu-reply-privacy">{tr ? 'Yanıtın yalnızca hediyeyi hazırlayan hesap sahibine gönderilir.' : 'Your reply is sent privately to the gift creator.'}</small>
    </section>
  );
}
