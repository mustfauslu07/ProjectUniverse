'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

// PU_COSMIC_CELESTIAL_MYSTIQUE_V8: a moonlit observatory with restrained, original vector ornamentation.
interface CosmicSkyPanelProps {
  eventAt: string;
  location: string;
  latitude: number;
  longitude: number;
  locale: 'tr' | 'en';
}
interface CosmicTimeCapsulePanelProps {
  unlockAt?: string;
  title?: string;
  message?: string;
  locale: 'tr' | 'en';
}
type BrightStar = { id: string; name: string; ra: number; dec: number; magnitude: number };
type PlottedStar = BrightStar & { x: number; y: number; radius: number };

// Curated naked-eye stars, with J2000 right ascension (hours) and declination (degrees).
const BRIGHT_STARS: BrightStar[] = [
  { id: 'sirius', name: 'Sirius', ra: 6.75248, dec: -16.7161, magnitude: -1.46 },
  { id: 'canopus', name: 'Canopus', ra: 6.3992, dec: -52.6957, magnitude: -0.74 },
  { id: 'arcturus', name: 'Arcturus', ra: 14.261, dec: 19.1825, magnitude: -0.05 },
  { id: 'vega', name: 'Vega', ra: 18.61565, dec: 38.7837, magnitude: 0.03 },
  { id: 'capella', name: 'Capella', ra: 5.27815, dec: 45.998, magnitude: 0.08 },
  { id: 'rigel', name: 'Rigel', ra: 5.2423, dec: -8.2016, magnitude: 0.13 },
  { id: 'procyon', name: 'Procyon', ra: 7.65503, dec: 5.225, magnitude: 0.34 },
  { id: 'betelgeuse', name: 'Betelgeuse', ra: 5.91953, dec: 7.4071, magnitude: 0.42 },
  { id: 'altair', name: 'Altair', ra: 19.8464, dec: 8.8683, magnitude: 0.77 },
  { id: 'aldebaran', name: 'Aldebaran', ra: 4.59867, dec: 16.5093, magnitude: 0.86 },
  { id: 'spica', name: 'Spica', ra: 13.4199, dec: -11.1614, magnitude: 0.97 },
  { id: 'antares', name: 'Antares', ra: 16.4901, dec: -26.432, magnitude: 1.06 },
  { id: 'pollux', name: 'Pollux', ra: 7.75527, dec: 28.0262, magnitude: 1.14 },
  { id: 'fomalhaut', name: 'Fomalhaut', ra: 22.9608, dec: -29.6222, magnitude: 1.16 },
  { id: 'deneb', name: 'Deneb', ra: 20.6905, dec: 45.2803, magnitude: 1.25 },
  { id: 'regulus', name: 'Regulus', ra: 10.1395, dec: 11.9672, magnitude: 1.35 },
  { id: 'castor', name: 'Castor', ra: 7.57667, dec: 31.8883, magnitude: 1.58 },
  { id: 'bellatrix', name: 'Bellatrix', ra: 5.41885, dec: 6.3497, magnitude: 1.64 },
  { id: 'alnilam', name: 'Alnilam', ra: 5.60356, dec: -1.2019, magnitude: 1.69 },
  { id: 'alnitak', name: 'Alnitak', ra: 5.6793, dec: -1.9426, magnitude: 1.77 },
  { id: 'mintaka', name: 'Mintaka', ra: 5.53344, dec: -0.2991, magnitude: 2.23 },
  { id: 'polaris', name: 'Polaris', ra: 2.5303, dec: 89.2641, magnitude: 1.98 },
  { id: 'dubhe', name: 'Dubhe', ra: 11.0621, dec: 61.7508, magnitude: 1.79 },
  { id: 'merak', name: 'Merak', ra: 11.0307, dec: 56.3824, magnitude: 2.37 },
  { id: 'phecda', name: 'Phecda', ra: 11.8972, dec: 53.6948, magnitude: 2.44 },
  { id: 'megrez', name: 'Megrez', ra: 12.257, dec: 57.0326, magnitude: 3.31 },
  { id: 'alioth', name: 'Alioth', ra: 12.9005, dec: 55.9598, magnitude: 1.77 },
  { id: 'mizar', name: 'Mizar', ra: 13.3987, dec: 54.9254, magnitude: 2.23 },
  { id: 'alkaid', name: 'Alkaid', ra: 13.7923, dec: 49.3133, magnitude: 1.86 },
  { id: 'schedar', name: 'Schedar', ra: 0.6751, dec: 56.5373, magnitude: 2.24 },
  { id: 'caph', name: 'Caph', ra: 0.1529, dec: 59.1498, magnitude: 2.28 },
  { id: 'gamma-cas', name: 'Cih', ra: 0.9451, dec: 60.7167, magnitude: 2.47 },
];
const CONSTELLATION_LINES: Array<[string, string]> = [
  ['betelgeuse', 'bellatrix'], ['bellatrix', 'mintaka'], ['mintaka', 'alnilam'], ['alnilam', 'alnitak'], ['alnitak', 'rigel'], ['rigel', 'betelgeuse'],
  ['dubhe', 'merak'], ['merak', 'phecda'], ['phecda', 'megrez'], ['megrez', 'alioth'], ['alioth', 'mizar'], ['mizar', 'alkaid'],
  ['schedar', 'caph'], ['caph', 'gamma-cas'], ['gamma-cas', 'schedar'],
];
function wrapDegrees(value: number) { return ((value % 360) + 360) % 360; }
function skyCoordinates(eventDate: Date, latitude: number, longitude: number): PlottedStar[] {
  const julianDate = eventDate.getTime() / 86400000 + 2440587.5;
  const days = julianDate - 2451545;
  const centuries = days / 36525;
  const gmst = wrapDegrees(280.46061837 + 360.98564736629 * days + 0.000387933 * centuries ** 2 - centuries ** 3 / 38710000);
  const localSidereal = wrapDegrees(gmst + longitude);
  const lat = latitude * Math.PI / 180;
  return BRIGHT_STARS.flatMap((star): PlottedStar[] => {
    const dec = star.dec * Math.PI / 180;
    let hourAngle = (localSidereal - star.ra * 15) * Math.PI / 180;
    if (hourAngle > Math.PI) hourAngle -= Math.PI * 2;
    const sinAltitude = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(hourAngle);
    const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude)));
    if (altitude <= 0) return [];
    const azimuth = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) + Math.PI;
    const radius = (90 - altitude * 180 / Math.PI) / 90 * 82;
    return [{ ...star, x: 180 + Math.sin(azimuth) * radius, y: 106 - Math.cos(azimuth) * radius, radius: Math.max(1.5, 4.1 - Math.max(0, star.magnitude) * 0.8) }];
  });
}
function getMoonPhase(date: Date) {
  const julianDate = date.getTime() / 86400000 + 2440587.5;
  const phase = ((julianDate - 2451550.1) / 29.530588853 % 1 + 1) % 1;
  const illumination = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  const names = ['Yeni Ay', 'Büyüyen Hilal', 'İlk Dördün', 'Büyüyen Şişkin Ay', 'Dolunay', 'Küçülen Şişkin Ay', 'Son Dördün', 'Küçülen Hilal'];
  const namesEn = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  const index = Math.min(7, Math.floor(phase * 8 + 0.5) % 8);
  return { phase, illumination, name: names[index], nameEn: namesEn[index] };
}
function countdownParts(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return { days: Math.floor(seconds / 86400), hours: Math.floor((seconds % 86400) / 3600), minutes: Math.floor((seconds % 3600) / 60), seconds: seconds % 60 };
}

export function CosmicSkyPanel({ eventAt, location, latitude, longitude, locale }: CosmicSkyPanelProps) {
  const date = useMemo(() => new Date(eventAt), [eventAt]);
  const stars = useMemo(() => skyCoordinates(date, latitude, longitude), [date, latitude, longitude]);
  const moon = useMemo(() => getMoonPhase(date), [date]);
  const byId = useMemo(() => new Map<string, PlottedStar>(stars.map((star) => [star.id, star] as const)), [stars]);
  const lines = useMemo(() => CONSTELLATION_LINES.flatMap(([a, b]) => {
    const first = byId.get(a); const second = byId.get(b);
    return first && second ? [{ id: `${a}-${b}`, x1: first.x, y1: first.y, x2: second.x, y2: second.y }] : [];
  }), [byId]);
  const dateLabel = useMemo(() => new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'long', timeStyle: 'short' }).format(date), [date, locale]);
  return (
    <section className="cosmic-sky-panel">
      <div className="cosmic-special-kicker"><svg className="cosmic-kicker-moon" viewBox="0 0 16 16" aria-hidden="true"><path d="M11.8 2.3a6.2 6.2 0 1 0 1.9 10.1A6.5 6.5 0 0 1 11.8 2.3Z" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/></svg><span>{locale === 'tr' ? 'O GECENİN GÖKYÜZÜ' : 'THE SKY THAT NIGHT'}</span></div>
      <div className="cosmic-sky-heading"><div><h3>{locale === 'tr' ? 'Tam o anda, tam orada.' : 'That moment, that place.'}</h3><p>{location} · {dateLabel}</p></div>
        <div className="cosmic-moon-summary"><span className="cosmic-moon-disc" data-phase={Math.round(moon.phase * 8) % 8} /><span><strong>{locale === 'tr' ? moon.name : moon.nameEn}</strong><small>{Math.round(moon.illumination * 100)}% {locale === 'tr' ? 'aydınlık' : 'illumination'}</small></span></div>
      </div>
      <div className="cosmic-sky-chart-wrap">
        <svg className="cosmic-sky-chart" viewBox="0 0 360 220" role="img" aria-label={locale === 'tr' ? 'Tanışma anındaki parlak yıldızların gökyüzü haritası' : 'Bright-star sky chart for the meeting moment'}>
          <defs><radialGradient id="cosmic-sky-wash"><stop offset="0" stopColor="#9b81ba" stopOpacity=".16"/><stop offset="1" stopColor="#080912" stopOpacity="0"/></radialGradient><filter id="cosmic-star-glow"><feGaussianBlur stdDeviation="2.4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
          <rect width="360" height="220" rx="13" fill="#080a13"/><circle cx="180" cy="106" r="88" fill="url(#cosmic-sky-wash)"/><circle cx="180" cy="106" r="82" fill="none" stroke="rgba(222,199,158,.2)" strokeDasharray="3 5"/><circle cx="180" cy="106" r="55" fill="none" stroke="rgba(222,199,158,.11)"/><circle cx="180" cy="106" r="27" fill="none" stroke="rgba(222,199,158,.08)"/><path d="M92 106H268M180 18V194" stroke="rgba(222,199,158,.08)" strokeDasharray="2 5"/>
          <text x="180" y="13" textAnchor="middle" className="cosmic-chart-direction">N</text><text x="180" y="214" textAnchor="middle" className="cosmic-chart-direction">S</text>
          {lines.map((line) => <line key={line.id} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} stroke="#c6a8e0" strokeOpacity=".25" strokeWidth=".8"/>)}
          {stars.map((star) => (
            <g key={star.id} className="cosmic-chart-star" filter="url(#cosmic-star-glow)">
              <circle cx={star.x} cy={star.y} r={star.radius * 3.1} fill="#d8c4e8" opacity=".075" />
              <path d={`M ${star.x} ${star.y - star.radius * 2.4} L ${star.x} ${star.y + star.radius * 2.4} M ${star.x - star.radius * 2.1} ${star.y} L ${star.x + star.radius * 2.1} ${star.y}`} stroke="#fff2e8" strokeOpacity=".44" strokeWidth=".55" />
              <circle cx={star.x} cy={star.y} r={star.radius} fill="#fff7ed" />
            </g>
          ))}
          {stars.filter((star) => star.magnitude < 1.1).map((star) => <text key={`${star.id}-label`} x={star.x + 6} y={star.y - 5} className="cosmic-star-label">{star.name}</text>)}
        </svg>
        <div className="cosmic-sky-chart-caption">{stars.length} {locale === 'tr' ? 'parlak yıldız · ufkun üzerindeki konumlar' : 'bright stars · positions above the horizon'}</div>
        <div className="cosmic-sky-ornament" aria-hidden="true">
          <svg className="cosmic-sky-linework" viewBox="0 0 360 42" role="presentation">
            <path d="M8 21H126M234 21H352" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth=".8" />
            <path d="M126 21C145 21 145 8 164 8S183 34 180 21 195 8 214 8 215 21 234 21" fill="none" stroke="currentColor" strokeOpacity=".52" strokeWidth=".85" />
            <circle cx="180" cy="21" r="12" fill="none" stroke="currentColor" strokeOpacity=".62" strokeWidth=".8" />
            <circle cx="180" cy="21" r="3.2" fill="currentColor" fillOpacity=".85" />
            <path d="M180 2V7M180 35V40M161 21H166M194 21H199" stroke="currentColor" strokeOpacity=".55" strokeWidth=".8" strokeLinecap="round" />
            <circle cx="28" cy="21" r="2" fill="currentColor" /><circle cx="332" cy="21" r="2" fill="currentColor" />
            <path d="M54 16l2.5 5L54 26l-2.5-5Z M306 16l2.5 5-2.5 5-2.5-5Z" fill="none" stroke="currentColor" strokeOpacity=".65" strokeWidth=".8" />
          </svg>
        </div>
      </div>
      <p className="cosmic-sky-footnote">{locale === 'tr' ? 'Harita, parlak yıldızların katalog koordinatlarından ve seçilen konum-zamandan hesaplanır. Hava durumu, atmosfer ve şehir ışıkları hesaba katılmaz.' : 'Positions are calculated from a curated bright-star catalogue and the selected location and time. Weather, atmosphere and light pollution are not modelled.'}</p>
    </section>
  );
}

export function CosmicTimeCapsulePanel({ unlockAt, title, message, locale }: CosmicTimeCapsulePanelProps) {
  // Keep the first server and client render identical; start the live clock after hydration.
  const [now, setNow] = useState<number | null>(null);
  const reloadStarted = useRef(false);
  const unlockTime = unlockAt ? Date.parse(unlockAt) : null;
  const validUnlockTime = unlockTime !== null && Number.isFinite(unlockTime);
  const clockReady = now !== null;
  const locked = validUnlockTime && (!clockReady || now < unlockTime);
  const countdown = validUnlockTime && now !== null ? countdownParts(unlockTime - now) : null;
  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  useEffect(() => {
    if (!validUnlockTime || !clockReady || locked || message || reloadStarted.current) return;
    reloadStarted.current = true;
    const timer = window.setTimeout(() => window.location.reload(), 900);
    return () => window.clearTimeout(timer);
  }, [validUnlockTime, clockReady, locked, message]);
  return (
    <section className={`cosmic-capsule-panel ${locked ? 'is-locked' : 'is-open'}`}>
      <div className="cosmic-special-kicker">{locale === 'tr' ? 'ZAMAN KAPSÜLÜ' : 'TIME CAPSULE'}</div><div className="cosmic-capsule-mark" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M14 2.8 16.6 11.4 25.2 14 16.6 16.6 14 25.2 11.4 16.6 2.8 14 11.4 11.4Z" fill="none" stroke="currentColor" strokeWidth=".9"/><circle cx="14" cy="14" r="2.1" fill="currentColor"/></svg></div>
      <h3>{title?.trim() || (locale === 'tr' ? 'Gelecekten sana bir not.' : 'A note from the future.')}</h3>
      {locked ? (
        <>
          <p>{locale === 'tr' ? 'Bu mektup, zamanı geldiğinde açılacak. Şimdilik yalnızca sana saklandı.' : 'This letter will open when its time arrives. Until then, it is kept just for you.'}</p>
          {countdown ? (
            <div className="cosmic-countdown">{([['days', locale === 'tr' ? 'GÜN' : 'DAYS'], ['hours', locale === 'tr' ? 'SAAT' : 'HOURS'], ['minutes', locale === 'tr' ? 'DAKİKA' : 'MIN'], ['seconds', locale === 'tr' ? 'SANİYE' : 'SEC']] as const).map(([key, label]) => <div key={key}><strong>{String(countdown[key]).padStart(2, '0')}</strong><small>{label}</small></div>)}</div>
          ) : <div className="cosmic-countdown-placeholder" aria-hidden="true" />}
        </>
      ) : validUnlockTime && !message ? (
        <p>{locale === 'tr' ? 'Kapsülün mührü açılıyor…' : 'The capsule seal is opening…'}</p>
      ) : (
        <div className="cosmic-capsule-message">{message?.trim() || (locale === 'tr' ? 'Bu kapsüle henüz bir mesaj eklenmemiş.' : 'No message has been added to this capsule yet.')}</div>
      )}
      <div className="cosmic-capsule-seal">{locked ? (locale === 'tr' ? 'ZAMANI GELİNCE AÇILACAK' : 'OPENS AT ITS TIME') : (locale === 'tr' ? 'SANA SAKLANDI' : 'KEPT FOR YOU')}</div>
    </section>
  );
}