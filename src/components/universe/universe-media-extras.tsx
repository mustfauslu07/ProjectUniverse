'use client';

import { useEffect, useMemo, useState } from 'react';
import type { UniverseConfig } from '@/types/universe';

export function UniverseMediaExtras({ universe }: { universe: UniverseConfig }) {
  const [selectedTrack, setSelectedTrack] = useState(0);
  const [selectedPhoto, setSelectedPhoto] = useState<number | null>(null);
  const tracks = useMemo(() => (universe.musicPlaylist ?? []).filter((url) => /^https:\/\//i.test(url)), [universe.musicPlaylist]);
  const photos = useMemo(() => universe.memories.filter((memory) => Boolean(memory.photo)), [universe.memories]);
  const locations = universe.memories.filter((memory) => Number.isFinite(memory.latitude) && Number.isFinite(memory.longitude)
    && memory.latitude! >= -90 && memory.latitude! <= 90 && memory.longitude! >= -180 && memory.longitude! <= 180);
  const tr = universe.locale === 'tr';
  const voiceSrc = universe.voiceMessageUrl || (universe.voiceMessageAssetId ? `/api/media/${encodeURIComponent(universe.voiceMessageAssetId)}` : '');
  const activeTrack = tracks[Math.min(selectedTrack, Math.max(0, tracks.length - 1))];

  useEffect(() => {
    if (selectedPhoto === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedPhoto(null);
      if (event.key === 'ArrowRight') setSelectedPhoto((current) => current === null ? null : (current + 1) % photos.length);
      if (event.key === 'ArrowLeft') setSelectedPhoto((current) => current === null ? null : (current - 1 + photos.length) % photos.length);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedPhoto, photos.length]);

  if (!tracks.length && !voiceSrc && !locations.length && !photos.length && !universe.welcomeMessage?.trim()) return null;

  const minLat = locations.length ? Math.min(...locations.map((item) => item.latitude!)) : 0;
  const maxLat = locations.length ? Math.max(...locations.map((item) => item.latitude!)) : 0;
  const minLon = locations.length ? Math.min(...locations.map((item) => item.longitude!)) : 0;
  const maxLon = locations.length ? Math.max(...locations.map((item) => item.longitude!)) : 0;
  const padLat = Math.max(0.015, (maxLat - minLat) * 0.25);
  const padLon = Math.max(0.02, (maxLon - minLon) * 0.25);
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${minLon - padLon}%2C${minLat - padLat}%2C${maxLon + padLon}%2C${maxLat + padLat}&layer=mapnik`;

  return (
    <section className="pu-media-extras">
      {universe.welcomeMessage?.trim() ? (
        <div className="pu-welcome-note-card">
          <span className="eyebrow">{tr ? 'SANA ÖZEL BİR NOT' : 'A NOTE, JUST FOR YOU'}</span>
          <span className="pu-welcome-note-star" aria-hidden="true">✦</span>
          <p>{universe.welcomeMessage}</p>
          <span className="pu-welcome-note-signature">{tr ? 'Bu evren senin için hazırlandı.' : 'This universe was made for you.'}</span>
        </div>
      ) : null}

      {photos.length ? (
        <div className="pu-memory-gallery">
          <div className="pu-memory-gallery-heading"><span className="eyebrow">{tr ? 'FOTOĞRAFLARIMIZ' : 'OUR PHOTOGRAPHS'}</span><h3>{tr ? 'Birlikte biriktirdiğimiz kareler' : 'Little moments, kept close'}</h3><p>{tr ? 'Bir fotoğrafı seçerek daha yakından bakabilirsin.' : 'Choose a photograph to take a closer look.'}</p></div>
          <div className="pu-memory-gallery-grid">
            {photos.map((memory, index) => (
              <button type="button" className="pu-memory-gallery-item" key={memory.id} onClick={() => setSelectedPhoto(index)} aria-label={`${memory.title || (tr ? 'Fotoğraf' : 'Photograph')} · ${index + 1}/${photos.length}`}>
                <img src={memory.photo} alt={memory.photoAlt || memory.title || (tr ? 'Anı fotoğrafı' : 'Memory photograph')} loading="lazy" />
                <span><strong>{memory.title || (tr ? 'Bir anımız' : 'A memory')}</strong><small>{memory.date}</small></span>
              </button>
            ))}
          </div>
          {selectedPhoto !== null && photos[selectedPhoto] ? (
            <div className="pu-gallery-lightbox" role="dialog" aria-modal="true" aria-label={tr ? 'Fotoğraf galerisi' : 'Photo gallery'} onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPhoto(null); }}>
              <button type="button" className="pu-gallery-close" onClick={() => setSelectedPhoto(null)} aria-label={tr ? 'Galeriyi kapat' : 'Close gallery'}>×</button>
              <button type="button" className="pu-gallery-arrow is-prev" onClick={() => setSelectedPhoto((selectedPhoto - 1 + photos.length) % photos.length)} aria-label={tr ? 'Önceki fotoğraf' : 'Previous photo'}>‹</button>
              <figure><img src={photos[selectedPhoto].photo} alt={photos[selectedPhoto].photoAlt || photos[selectedPhoto].title} /><figcaption><strong>{photos[selectedPhoto].title}</strong><span>{photos[selectedPhoto].date} · {selectedPhoto + 1}/{photos.length}</span></figcaption></figure>
              <button type="button" className="pu-gallery-arrow is-next" onClick={() => setSelectedPhoto((selectedPhoto + 1) % photos.length)} aria-label={tr ? 'Sonraki fotoğraf' : 'Next photo'}>›</button>
            </div>
          ) : null}
        </div>
      ) : null}

      {tracks.length ? (
        <div className="pu-playlist-card">
          <span className="eyebrow">{tr ? 'BU HİKÂYENİN SESLERİ' : 'THE SOUNDS OF THIS STORY'}</span>
          <h3>{tr ? 'Birlikte dinlemek için' : 'A little soundtrack'}</h3>
          <label>{tr ? 'Parça seç' : 'Choose a track'}
            <select value={Math.min(selectedTrack, Math.max(0, tracks.length - 1))} onChange={(event) => setSelectedTrack(Number(event.target.value))}>
              {tracks.map((track, index) => <option value={index} key={`${index}-${track}`}>{tr ? `Parça ${index + 1}` : `Track ${index + 1}`}</option>)}
            </select>
          </label>
          {activeTrack ? <audio controls preload="none" src={activeTrack} /> : null}
        </div>
      ) : null}
      {voiceSrc && (/^https:\/\//i.test(voiceSrc) || voiceSrc.startsWith('/api/')) ? (
        <div className="pu-voice-letter-card">
          <span className="eyebrow">{tr ? 'SESLİ MEKTUP' : 'A VOICE LETTER'}</span>
          <h3>{tr ? 'Sana söylemek istediklerim…' : 'A few words, just for you…'}</h3>
          <audio controls preload="none" src={voiceSrc} />
        </div>
      ) : null}
      {locations.length ? (
        <div className="pu-memory-map-card">
          <div><span className="eyebrow">{tr ? 'ANILARIMIZIN İZİNDE' : 'PLACES IN OUR STORY'}</span><h3>{tr ? 'Hikâyemizin durakları' : 'Places that shaped our story'}</h3></div>
          <iframe src={mapUrl} loading="lazy" title={tr ? 'Anıların haritası' : 'Map of shared memories'} referrerPolicy="no-referrer" />
          <div className="pu-memory-place-list">
            {locations.map((memory) => (
              <a key={memory.id} href={`https://www.openstreetmap.org/?mlat=${memory.latitude}&mlon=${memory.longitude}#map=14/${memory.latitude}/${memory.longitude}`} target="_blank" rel="noreferrer">
                <span>✦</span><span><strong>{memory.title}</strong><small>{memory.locationLabel || memory.date}</small></span><span aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
          <small className="pu-map-credit">{tr ? 'Harita OpenStreetMap tarafından sağlanır.' : 'Map data © OpenStreetMap contributors.'}</small>
        </div>
      ) : null}
    </section>
  );
}
