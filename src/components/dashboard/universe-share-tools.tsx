'use client';

import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';

type UniverseShareToolsProps = {
  title: string;
  publicSlug: string;
  siteUrl: string;
  accessMode: 'unlisted' | 'password';
  locale: 'tr' | 'en';
  senderName?: string;
};

export function UniverseShareTools({
  title,
  publicSlug,
  siteUrl,
  accessMode,
  locale,
  senderName = '',
}: UniverseShareToolsProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [currentOrigin, setCurrentOrigin] = useState('');
  const [qrError, setQrError] = useState('');
  const [message, setMessage] = useState('Senin için hazırladığım küçük evrene hoş geldin.');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  const canonicalUrl = useMemo(() => {
    if (!siteUrl || !publicSlug) return '';
    return `${siteUrl.replace(/\/+$/, '')}/u/${encodeURIComponent(publicSlug)}`;
  }, [siteUrl, publicSlug]);

  const shareUrl = useMemo(() => {
    if (canonicalUrl) return canonicalUrl;
    return currentOrigin && publicSlug ? `${currentOrigin}/u/${encodeURIComponent(publicSlug)}` : '';
  }, [canonicalUrl, currentOrigin, publicSlug]);

  useEffect(() => {
    setCurrentOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let active = true;
    if (!canonicalUrl) {
      setQrDataUrl('');
      setQrError('');
      return () => { active = false; };
    }

    setQrError('');
    QRCode.toDataURL(canonicalUrl, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      width: 1200,
      margin: 4,
      color: { dark: '#17131c', light: '#ffffff' },
    }).then((dataUrl) => {
      if (active) setQrDataUrl(dataUrl);
    }).catch(() => {
      if (active) setQrError('QR kodu oluşturulamadı. Sayfayı yenileyip tekrar deneyin.');
    });

    return () => { active = false; };
  }, [canonicalUrl]);

  const shareText = useMemo(() => {
    const intro = message.trim() || (locale === 'tr' ? 'Senin için küçük bir sürpriz hazırladım.' : 'I made a little surprise for you.');
    return `${intro}\n${shareUrl}`;
  }, [message, shareUrl, locale]);

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setFeedback(locale === 'tr' ? 'Bağlantı kopyalandı.' : 'Link copied.');
    } catch {
      setFeedback(locale === 'tr' ? 'Kopyalama desteklenmiyor. Bağlantıyı karttan seçebilirsiniz.' : 'Copy is unavailable. Select the link on the card.');
    }
  };

  const shareNative = async () => {
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({ title, text: message.trim(), url: shareUrl });
        setFeedback(locale === 'tr' ? 'Paylaşım menüsü açıldı.' : 'Share sheet opened.');
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') setFeedback(error.message);
      }
    } else {
      await copyLink();
    }
  };

  const shareWhatsApp = () => {
    if (!shareUrl) return;
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const anchor = document.createElement('a');
    anchor.href = qrDataUrl;
    anchor.download = 'project-universe-kalici-qr.png';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const printCard = () => {
    if (!qrDataUrl || isPrinting) return;
    setIsPrinting(true);
    window.setTimeout(() => {
      window.print();
      setIsPrinting(false);
    }, 150);
  };

  const tr = locale === 'tr';

  return (
    <section className={`universe-share-tools${isPrinting ? ' is-printing' : ''}`} aria-label={tr ? 'Evren paylaşım araçları' : 'Universe sharing tools'}>
      <div className="universe-share-heading">
        <div>
          <span>{tr ? 'KALICI PAYLAŞIM' : 'PERMANENT SHARING'}</span>
          <h3>{tr ? 'QR kod ve hediye kartı' : 'QR code and gift card'}</h3>
          <p>{tr ? 'QR kod, değişmeyen yayın adresin üzerinden oluşturulur.' : 'The QR code uses your permanent published address.'}</p>
        </div>
        <span className="universe-share-fixed-label">{tr ? 'SABİT LİNK' : 'FIXED LINK'}</span>
      </div>

      {!siteUrl ? (
        <div className="universe-share-domain-warning" role="status">
          <strong>{tr ? 'Kalıcı QR için özel alan adı gerekli' : 'A custom domain is required for a permanent QR'}</strong>
          <p>{tr ? 'NEXT_PUBLIC_SITE_URL henüz ayarlı değil. WhatsApp ve bağlantı paylaşımı mevcut site adresini kullanır; bu adres geçici olabilir. Özel alan adını bağlamadan QR indirme ve baskı etkinleşmez.' : 'NEXT_PUBLIC_SITE_URL is not configured. Copy and WhatsApp use the current site address, which may be temporary. QR download and printing stay disabled until the custom domain is configured.'}</p>
        </div>
      ) : null}
      <>
          <div className="universe-share-print-area">
            <div className="universe-share-print-card">
              <div className="universe-share-card-stars" aria-hidden="true">✦　·　✧　·　✦</div>
              <span className="universe-share-card-brand">PROJECT <i>UNIVERSE</i></span>
              <span className="universe-share-card-kicker">{tr ? 'SANA ÖZEL BİR EVREN' : 'A UNIVERSE MADE FOR YOU'}</span>
              <h4>{title}</h4>
              <p>{message.trim() || (tr ? 'Birlikte biriktirdiğiniz anlara küçük bir yolculuk.' : 'A little journey through your memories together.')}</p>
              {qrDataUrl ? <img className="universe-share-qr-image" src={qrDataUrl} alt={tr ? 'Kalıcı evren bağlantısının QR kodu' : 'QR code for the permanent universe link'} /> : <div className="universe-share-qr-placeholder">{tr ? (siteUrl ? 'QR hazırlanıyor…' : 'Alan adı bağlanınca QR burada') : (siteUrl ? 'Preparing QR…' : 'QR appears after domain setup')}</div>}
              {senderName.trim() ? <small className="universe-share-card-sender">Hazırlayan: {senderName}</small> : null}
              <span className="universe-share-scan-caption">{tr ? 'KAMERANI AÇ · EVRENİ KEŞFET' : 'OPEN YOUR CAMERA · EXPLORE'}</span>
              <span className="universe-share-card-footer">PROJECT UNIVERSE · {tr ? 'BİRLİKTE BİR HİKÂYE' : 'A STORY TOGETHER'}</span>
            </div>
          </div>

          <label className="universe-share-message-label">
            <span>{tr ? 'Hediye kartına / paylaşım mesajına not ekle' : 'Add a note to the gift card / share message'}</span>
            <textarea value={message} maxLength={180} rows={2} onChange={(event) => setMessage(event.target.value)} />
          </label>

          <div className="universe-share-url-row">
            <span>{shareUrl || (tr ? 'Bağlantı hazırlanıyor…' : 'Preparing link…')}</span>
            <button type="button" onClick={() => void copyLink()} disabled={!shareUrl}>{tr ? 'Kopyala' : 'Copy'}</button>
          </div>
          <div className="universe-share-actions">
            <button type="button" className="universe-share-primary" onClick={downloadQr} disabled={!qrDataUrl}>{tr ? 'QR PNG indir' : 'Download QR PNG'}</button>
            <button type="button" onClick={printCard} disabled={!qrDataUrl}>{tr ? 'A6 kartı yazdır' : 'Print A6 card'}</button>
            <button type="button" onClick={shareWhatsApp} disabled={!shareUrl}>{tr ? 'WhatsApp' : 'WhatsApp'}</button>
            <button type="button" onClick={() => void shareNative()} disabled={!shareUrl}>{tr ? 'Paylaş' : 'Share'}</button>
          </div>
          {accessMode === 'password' ? (
            <p className="universe-share-password-note">{tr ? 'Bu evren şifreli. QR kod yalnızca bağlantıyı açar; şifreyi hediye ettiğin kişiye ayrıca iletmelisin.' : 'This universe is password protected. The QR only opens the link; share the password separately.'}</p>
          ) : null}
          {qrError ? <p className="universe-share-feedback is-error" role="status">{qrError}</p> : null}
          {feedback ? <p className="universe-share-feedback" role="status">{feedback}</p> : null}
      </>
    </section>
  );
}