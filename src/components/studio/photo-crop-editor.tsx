'use client';

import { useState } from 'react';

type Props = { source: string; onCancel: () => void; onApply: (dataUrl: string) => void };

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Fotoğraf düzenleyiciye yüklenemedi.'));
    image.src = source;
  });
}

export function PhotoCropEditor({ source, onCancel, onApply }: Props) {
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const image = await loadImage(source);
      const output = document.createElement('canvas');
      output.width = 1200;
      output.height = 900;
      const context = output.getContext('2d');
      if (!context) throw new Error('Fotoğraf düzenleyici başlatılamadı.');
      context.fillStyle = '#f7f2eb';
      context.fillRect(0, 0, output.width, output.height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      const radians = (rotation * Math.PI) / 180;
      const rotatedWidth = Math.abs(image.width * Math.cos(radians)) + Math.abs(image.height * Math.sin(radians));
      const rotatedHeight = Math.abs(image.width * Math.sin(radians)) + Math.abs(image.height * Math.cos(radians));
      const scale = Math.max(output.width / rotatedWidth, output.height / rotatedHeight) * zoom;
      context.save();
      context.translate(output.width / 2 + (x / 100) * output.width * 0.42, output.height / 2 + (y / 100) * output.height * 0.42);
      context.rotate(radians);
      context.drawImage(image, (-image.width * scale) / 2, (-image.height * scale) / 2, image.width * scale, image.height * scale);
      context.restore();
      onApply(output.toDataURL('image/jpeg', 0.84));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Fotoğraf düzenlenemedi.');
    } finally { setBusy(false); }
  };

  return (
    <div className="pu-photo-editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <section className="pu-photo-editor" role="dialog" aria-modal="true" aria-labelledby="pu-photo-editor-title">
        <div className="pu-photo-editor-head"><div><span className="eyebrow">STUDIO · PHOTO LAB</span><h2 id="pu-photo-editor-title">Fotoğrafı düzenle</h2></div><button type="button" onClick={onCancel} aria-label="Düzenleyiciyi kapat">×</button></div>
        <div className="pu-photo-crop-frame"><img src={source} alt="Düzenlenecek fotoğraf önizlemesi" style={{ transform: `translate(${x * 0.55}%, ${y * 0.55}%) rotate(${rotation}deg) scale(${zoom})` }} /></div>
        <div className="pu-photo-editor-controls">
          <div className="pu-photo-rotate-row"><span>Çevir</span><button type="button" onClick={() => setRotation((value) => (value + 270) % 360)}>↶ Sola döndür</button><button type="button" onClick={() => setRotation((value) => (value + 90) % 360)}>↷ Sağa döndür</button></div>
          <label>Yakınlaştır <strong>{zoom.toFixed(1)}×</strong><input type="range" min="1" max="2.2" step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
          <label>Yatay konum <input type="range" min="-45" max="45" step="1" value={x} onChange={(event) => setX(Number(event.target.value))} /></label>
          <label>Dikey konum <input type="range" min="-45" max="45" step="1" value={y} onChange={(event) => setY(Number(event.target.value))} /></label>
        </div>
        <p className="pu-photo-editor-note">Fotoğraf 4:3 oranında kırpılır. Orijinal dosyan değişmez; düzenlenmiş kopya evrene kaydedilir.</p>
        {error ? <p className="pu-opening-error" role="alert">{error}</p> : null}
        <div className="pu-photo-editor-actions"><button type="button" className="secondary-button" onClick={onCancel}>Vazgeç</button><button type="button" className="primary-button" disabled={busy} onClick={() => void apply()}>{busy ? 'Hazırlanıyor…' : 'Kırpmayı uygula'}</button></div>
      </section>
    </div>
  );
}
