$ErrorActionPreference = 'Stop'
$projectRoot = (Get-Location).Path
$expectedBranch = 'design/universe-redesign'
$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -ne $expectedBranch) {
  throw "Guvenlik icin durduruldu. Beklenen dal: $expectedBranch; mevcut dal: $branch"
}

$required = @(
  'src/types/universe.ts',
  'src/types/database.ts',
  'src/lib/universe/repository.ts',
  'src/components/studio/universe-studio.tsx',
  'src/components/universe/cosmic-timeline.tsx',
  'src/app/globals.css',
  'supabase/migrations/0014_birthday_content_and_save.sql'
)
foreach ($file in $required) {
  $full = Join-Path $projectRoot ($file -replace '/', '\')
  if (-not (Test-Path -LiteralPath $full)) { throw "Gerekli dosya bulunamadi: $file" }
}
if (Test-Path -LiteralPath (Join-Path $projectRoot 'src/components/universe/cosmic-specials.tsx')) {
  throw 'cosmic-specials.tsx zaten var. Var olan dosya ezilmedi.'
}
if (Test-Path -LiteralPath (Join-Path $projectRoot 'supabase/migrations/0015_cosmic_story_features.sql')) {
  throw '0015 migration dosyasi zaten var. Tekrar yazilmadi.'
}

$cosmicCurrent = [System.IO.File]::ReadAllText((Join-Path $projectRoot 'src/components/universe/cosmic-timeline.tsx'))
if (-not $cosmicCurrent.Contains('PU_COSMIC_DNA_HELIX_V7')) {
  throw 'Mevcut Cosmic DNA V7 sahnesi bulunamadi. Dogru surum olmadan degisiklik yapilmadi.'
}
if ($cosmicCurrent.Contains('PU_COSMIC_HOLD_TO_MERGE_V1')) {
  throw 'Cosmic hold-to-merge ozelligi zaten eklenmis gorunuyor.'
}

function Get-ProjectPath([string]$relativePath) {
  return Join-Path $projectRoot ($relativePath -replace '/', '\')
}
function Read-ProjectFile([string]$relativePath) {
  return [System.IO.File]::ReadAllText((Get-ProjectPath $relativePath))
}
function Replace-Exactly([string]$content, [string]$oldText, [string]$newText, [int]$expectedCount, [string]$description) {
  $lineEnding = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
  $normalized = $content.Replace("`r`n", "`n")
  $old = $oldText.Replace("`r`n", "`n")
  $new = $newText.Replace("`r`n", "`n")
  $count = ([regex]::Matches($normalized, [regex]::Escape($old))).Count
  if ($count -ne $expectedCount) {
    throw "$description icin beklenen $expectedCount eslesme bulundu; bulunan: $count. Dosyalara henuz yazilmadi."
  }
  $result = $normalized.Replace($old, $new)
  if ($lineEnding -eq "`r`n") { $result = $result.Replace("`n", "`r`n") }
  return $result
}

# All edits are prepared in memory. Nothing is written until every source anchor passes.
$files = @{}
foreach ($file in $required) { $files[$file] = Read-ProjectFile $file }

# Shared universe model.
$universeTypeOld = '  birthdayLetter?: string;'
$universeTypeNew = @'
  birthdayLetter?: string;
  cosmicMergeMessage?: string;
  skyEventAt?: string;
  skyLocation?: string;
  skyLatitude?: number;
  skyLongitude?: number;
  capsuleTitle?: string;
  capsuleMessage?: string;
  capsuleUnlockAt?: string;
'@
$files['src/types/universe.ts'] = Replace-Exactly $files['src/types/universe.ts'] $universeTypeOld $universeTypeNew 1 'UniverseConfig cosmic feature fields'

# Supabase database typing: public universes row / insert and custom RPC.
$dbRowOld = 'birthday_letter: string;'
$dbRowNew = @'
birthday_letter: string;
          cosmic_merge_message: string; sky_event_at: string | null; sky_location: string;
          sky_latitude: number | null; sky_longitude: number | null; capsule_title: string;
          capsule_message: string; capsule_unlock_at: string | null;
'@
$files['src/types/database.ts'] = Replace-Exactly $files['src/types/database.ts'] $dbRowOld $dbRowNew 1 'Database universe row cosmic fields'
$dbInsertOld = 'birthday_letter?: string;'
$dbInsertNew = @'
birthday_letter?: string;
          cosmic_merge_message?: string; sky_event_at?: string | null; sky_location?: string;
          sky_latitude?: number | null; sky_longitude?: number | null; capsule_title?: string;
          capsule_message?: string; capsule_unlock_at?: string | null;
'@
$files['src/types/database.ts'] = Replace-Exactly $files['src/types/database.ts'] $dbInsertOld $dbInsertNew 1 'Database universe insert cosmic fields'
$dbRpcOld = '      save_birthday_content: { Args: { p_universe_id: string; p_message: string; p_letter: string }; Returns: undefined };'
$dbRpcNew = @'
      save_birthday_content: { Args: { p_universe_id: string; p_message: string; p_letter: string }; Returns: undefined };
      save_cosmic_features: { Args: { p_universe_id: string; p_cosmic_merge_message: string; p_sky_event_at: string | null; p_sky_location: string; p_sky_latitude: number | null; p_sky_longitude: number | null; p_capsule_title: string; p_capsule_message: string; p_capsule_unlock_at: string | null }; Returns: undefined };
'@
$files['src/types/database.ts'] = Replace-Exactly $files['src/types/database.ts'] $dbRpcOld $dbRpcNew 1 'Database cosmic feature RPC type'

# Public repository payload. The SQL function withholds capsule_message until release time.
$repoRowOld = '  birthday_letter: string;'
$repoRowNew = @'
  birthday_letter: string;
  cosmic_merge_message: string;
  sky_event_at: string | null;
  sky_location: string;
  sky_latitude: number | null;
  sky_longitude: number | null;
  capsule_title: string;
  capsule_message: string | null;
  capsule_unlock_at: string | null;
'@
$files['src/lib/universe/repository.ts'] = Replace-Exactly $files['src/lib/universe/repository.ts'] $repoRowOld $repoRowNew 1 'Public payload cosmic fields'
$repoMapOld = "    birthdayLetter: record.birthday_letter ?? '',"
$repoMapNew = @'
    birthdayLetter: record.birthday_letter ?? '',
    cosmicMergeMessage: record.cosmic_merge_message ?? '',
    skyEventAt: record.sky_event_at ?? undefined,
    skyLocation: record.sky_location ?? '',
    skyLatitude: record.sky_latitude ?? undefined,
    skyLongitude: record.sky_longitude ?? undefined,
    capsuleTitle: record.capsule_title ?? '',
    capsuleMessage: record.capsule_message ?? undefined,
    capsuleUnlockAt: record.capsule_unlock_at ?? undefined,
'@
$files['src/lib/universe/repository.ts'] = Replace-Exactly $files['src/lib/universe/repository.ts'] $repoMapOld $repoMapNew 1 'Public cosmic field mapping'

# Studio: local date-time inputs are stored as local values and converted to UTC at RPC boundary.
$studio = $files['src/components/studio/universe-studio.tsx']
$studioDateHelper = @'
function formatLocalDateTimeInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function slugify(value: string) {
'@
$studio = Replace-Exactly $studio 'function slugify(value: string) {' $studioDateHelper 1 'Studio local datetime helper'
$studioCloudLoad = @'
            birthdayLetter: row.birthday_letter ?? '',
            cosmicMergeMessage: row.cosmic_merge_message ?? '',
            skyEventAt: formatLocalDateTimeInput(row.sky_event_at),
            skyLocation: row.sky_location ?? '',
            skyLatitude: row.sky_latitude ?? undefined,
            skyLongitude: row.sky_longitude ?? undefined,
            capsuleTitle: row.capsule_title ?? '',
            capsuleMessage: row.capsule_message ?? '',
            capsuleUnlockAt: formatLocalDateTimeInput(row.capsule_unlock_at),
'@
$studio = Replace-Exactly $studio "            birthdayLetter: row.birthday_letter ?? ''," $studioCloudLoad 1 'Studio cloud load cosmic fields'
$studioBirthdaySaveOld = @'
        if (birthdayContentError) throw birthdayContentError;
      }
'@
$studioBirthdaySaveNew = @'
        if (birthdayContentError) throw birthdayContentError;
      }

      if (universe.capsuleUnlockAt && !universe.capsuleMessage?.trim()) {
        throw new Error('Zaman kapsülüne açılma tarihi verdiysen bir mektup da yazmalısın.');
      }

      const { error: cosmicFeaturesError } = await supabase.rpc('save_cosmic_features', {
        p_universe_id: savedId,
        p_cosmic_merge_message: universe.cosmicMergeMessage ?? '',
        p_sky_event_at: universe.skyEventAt ? new Date(universe.skyEventAt).toISOString() : null,
        p_sky_location: universe.skyLocation ?? '',
        p_sky_latitude: universe.skyLatitude ?? null,
        p_sky_longitude: universe.skyLongitude ?? null,
        p_capsule_title: universe.capsuleTitle ?? '',
        p_capsule_message: universe.capsuleMessage ?? '',
        p_capsule_unlock_at: universe.capsuleUnlockAt ? new Date(universe.capsuleUnlockAt).toISOString() : null,
      });
      if (cosmicFeaturesError) throw cosmicFeaturesError;
'@
$studio = Replace-Exactly $studio $studioBirthdaySaveOld $studioBirthdaySaveNew 1 'Studio cosmic feature cloud save'

$cosmicStudioFields = @'
            {universe.experience === 'cosmic-timeline' ? (
              <div className="studio-cosmic-features">
                <div className="studio-cosmic-features-heading"><span>KOZMİK DENEYİM</span><strong>Birleşme, gökyüzü ve gelecekten gelen not</strong><small>Bu ayarlar ziyaretçinin iki yıldızı birleştirmesinden sonra açılır.</small></div>
                <label className="studio-field studio-field-wide"><span>Yıldızlar birleşince görünecek gizli mesaj</span><textarea rows={3} maxLength={500} value={universe.cosmicMergeMessage ?? ''} onChange={(event) => updateUniverse('cosmicMergeMessage', event.target.value)} placeholder="İki yolun da sonunda birbirini bulması gibi..." /><small>En fazla 500 karakter.</small></label>
                <label className="studio-field studio-field-wide"><span>Tanıştığınız şehir</span><input list="cosmic-city-suggestions" value={universe.skyLocation ?? ''} maxLength={120} onChange={(event) => {
                  const value = event.target.value;
                  updateUniverse('skyLocation', value);
                  const cityPresets: Record<string, [number, number]> = {
                    'antalya, türkiye': [36.8969, 30.7133], 'istanbul, türkiye': [41.0082, 28.9784],
                    'ankara, türkiye': [39.9334, 32.8597], 'izmir, türkiye': [38.4237, 27.1428],
                    'bursa, türkiye': [40.1885, 29.0610], 'adana, türkiye': [36.9914, 35.3308],
                    'gaziantep, türkiye': [37.0662, 37.3833], 'konya, türkiye': [37.8746, 32.4932],
                    'trabzon, türkiye': [41.0027, 39.7168], 'eskisehir, türkiye': [39.7667, 30.5256],
                    'eskişehir, türkiye': [39.7667, 30.5256], 'mersin, türkiye': [36.8121, 34.6415],
                    'muğla, türkiye': [37.2153, 28.3636], 'diyarbakır, türkiye': [37.9144, 40.2306],
                  };
                  const coordinates = cityPresets[value.trim().toLocaleLowerCase('tr-TR')];
                  if (coordinates) {
                    updateUniverse('skyLatitude', coordinates[0]);
                    updateUniverse('skyLongitude', coordinates[1]);
                  }
                }} placeholder="Antalya, Türkiye" /><datalist id="cosmic-city-suggestions">
                  <option value="Antalya, Türkiye"/><option value="İstanbul, Türkiye"/><option value="Ankara, Türkiye"/><option value="İzmir, Türkiye"/><option value="Bursa, Türkiye"/><option value="Adana, Türkiye"/><option value="Gaziantep, Türkiye"/><option value="Konya, Türkiye"/><option value="Trabzon, Türkiye"/><option value="Eskişehir, Türkiye"/><option value="Mersin, Türkiye"/><option value="Muğla, Türkiye"/>
                </datalist><small>Listeden bir şehir seçersen koordinatlar otomatik dolar. Başka bir şehir için koordinatları elle girebilirsin.</small></label>
                <label className="studio-field"><span>Tanışma tarihi ve saati</span><input type="datetime-local" value={universe.skyEventAt ?? ''} onChange={(event) => updateUniverse('skyEventAt', event.target.value)} /><small>Saat bilinmiyorsa 21.00 seçebilirsin.</small></label>
                <label className="studio-field"><span>Enlem</span><input type="number" min={-90} max={90} step="any" value={universe.skyLatitude ?? ''} onChange={(event) => updateUniverse('skyLatitude', event.target.value === '' ? undefined : Math.max(-90, Math.min(90, Number(event.target.value))))} placeholder="36.8969" /></label>
                <label className="studio-field"><span>Boylam</span><input type="number" min={-180} max={180} step="any" value={universe.skyLongitude ?? ''} onChange={(event) => updateUniverse('skyLongitude', event.target.value === '' ? undefined : Math.max(-180, Math.min(180, Number(event.target.value))))} placeholder="30.7133" /></label>
                <div className="studio-cosmic-divider" />
                <label className="studio-field studio-field-wide"><span>Zaman kapsülü başlığı</span><input value={universe.capsuleTitle ?? ''} maxLength={120} onChange={(event) => updateUniverse('capsuleTitle', event.target.value)} placeholder="Gelecekteki sana..." /></label>
                <label className="studio-field studio-field-wide"><span>Zaman kapsülü mektubu</span><textarea rows={5} maxLength={4000} value={universe.capsuleMessage ?? ''} onChange={(event) => updateUniverse('capsuleMessage', event.target.value)} placeholder="Bu mesajı açtığında..." /><small>En fazla 4000 karakter. Kilitli kapsülün metni açılma tarihinden önce ziyaretçiye gönderilmez.</small></label>
                <label className="studio-field studio-field-wide"><span>Kapsülün açılacağı tarih ve saat</span><input type="datetime-local" value={universe.capsuleUnlockAt ?? ''} onChange={(event) => updateUniverse('capsuleUnlockAt', event.target.value)} /><small>Boş bırakırsan kapsül hemen açılabilir olur.</small></label>
              </div>
            ) : null}
'@
$oldStoryAnchor = @'
          </section>

          <section className="studio-section" id="memories">
'@
$newStoryAnchor = '          </section>' + "`n`n" + $cosmicStudioFields + "`n" + '          <section className="studio-section" id="memories">'
$studio = Replace-Exactly $studio $oldStoryAnchor $newStoryAnchor 1 'Studio cosmic settings panel'
$files['src/components/studio/universe-studio.tsx'] = $studio

# New sky chart + secure time capsule presentation component.
$files['src/components/universe/cosmic-specials.tsx'] = @'
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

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
      <div className="cosmic-special-kicker">{locale === 'tr' ? 'O GECENİN GÖKYÜZÜ' : 'THE SKY THAT NIGHT'}</div>
      <div className="cosmic-sky-heading"><div><h3>{locale === 'tr' ? 'Tam o anda, tam orada.' : 'That moment, that place.'}</h3><p>{location} · {dateLabel}</p></div>
        <div className="cosmic-moon-summary"><span className="cosmic-moon-disc" data-phase={Math.round(moon.phase * 8) % 8} /><span><strong>{locale === 'tr' ? moon.name : moon.nameEn}</strong><small>{Math.round(moon.illumination * 100)}% {locale === 'tr' ? 'aydınlık' : 'illumination'}</small></span></div>
      </div>
      <div className="cosmic-sky-chart-wrap">
        <svg className="cosmic-sky-chart" viewBox="0 0 360 220" role="img" aria-label={locale === 'tr' ? 'Tanışma anındaki parlak yıldızların gökyüzü haritası' : 'Bright-star sky chart for the meeting moment'}>
          <defs><radialGradient id="cosmic-sky-wash"><stop offset="0" stopColor="#9b81ba" stopOpacity=".16"/><stop offset="1" stopColor="#080912" stopOpacity="0"/></radialGradient><filter id="cosmic-star-glow"><feGaussianBlur stdDeviation="2.4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
          <rect width="360" height="220" rx="13" fill="#080a13"/><circle cx="180" cy="106" r="88" fill="url(#cosmic-sky-wash)"/><circle cx="180" cy="106" r="82" fill="none" stroke="rgba(222,199,158,.2)" strokeDasharray="3 5"/><circle cx="180" cy="106" r="55" fill="none" stroke="rgba(222,199,158,.11)"/><circle cx="180" cy="106" r="27" fill="none" stroke="rgba(222,199,158,.08)"/><path d="M92 106H268M180 18V194" stroke="rgba(222,199,158,.08)" strokeDasharray="2 5"/>
          <text x="180" y="13" textAnchor="middle" className="cosmic-chart-direction">N</text><text x="180" y="214" textAnchor="middle" className="cosmic-chart-direction">S</text>
          {lines.map((line) => <line key={line.id} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} stroke="#c6a8e0" strokeOpacity=".25" strokeWidth=".8"/>)}
          {stars.map((star) => <g key={star.id} filter="url(#cosmic-star-glow)"><circle cx={star.x} cy={star.y} r={star.radius} fill="#f8e8c8"/><circle cx={star.x} cy={star.y} r={star.radius * 2.6} fill="#e7c98c" opacity=".09"/></g>)}
          {stars.filter((star) => star.magnitude < 1.1).map((star) => <text key={`${star.id}-label`} x={star.x + 6} y={star.y - 5} className="cosmic-star-label">{star.name}</text>)}
        </svg>
        <div className="cosmic-sky-chart-caption">{stars.length} {locale === 'tr' ? 'parlak yıldız · ufkun üzerindeki konumlar' : 'bright stars · positions above the horizon'}</div>
      </div>
      <p className="cosmic-sky-footnote">{locale === 'tr' ? 'Harita, parlak yıldızların katalog koordinatlarından ve seçilen konum-zamandan hesaplanır. Hava durumu, atmosfer ve şehir ışıkları hesaba katılmaz.' : 'Positions are calculated from a curated bright-star catalogue and the selected location and time. Weather, atmosphere and light pollution are not modelled.'}</p>
    </section>
  );
}

export function CosmicTimeCapsulePanel({ unlockAt, title, message, locale }: CosmicTimeCapsulePanelProps) {
  const [now, setNow] = useState(() => Date.now());
  const reloadStarted = useRef(false);
  const unlockTime = unlockAt ? Date.parse(unlockAt) : null;
  const locked = unlockTime !== null && Number.isFinite(unlockTime) && now < unlockTime;
  const countdown = unlockTime !== null && Number.isFinite(unlockTime) ? countdownParts(unlockTime - now) : null;
  useEffect(() => { const interval = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(interval); }, []);
  useEffect(() => {
    if (!unlockTime || !Number.isFinite(unlockTime) || locked || message || reloadStarted.current) return;
    reloadStarted.current = true;
    const timer = window.setTimeout(() => window.location.reload(), 900);
    return () => window.clearTimeout(timer);
  }, [unlockTime, locked, message]);
  return (
    <section className={`cosmic-capsule-panel ${locked ? 'is-locked' : 'is-open'}`}>
      <div className="cosmic-special-kicker">{locale === 'tr' ? 'ZAMAN KAPSÜLÜ' : 'TIME CAPSULE'}</div><div className="cosmic-capsule-mark" aria-hidden="true">✧</div>
      <h3>{title?.trim() || (locale === 'tr' ? 'Gelecekten sana bir not.' : 'A note from the future.')}</h3>
      {locked && countdown ? <><p>{locale === 'tr' ? 'Bu mektup, zamanı geldiğinde açılacak. Şimdilik yalnızca sana saklandı.' : 'This letter will open when its time arrives. Until then, it is kept just for you.'}</p><div className="cosmic-countdown">{([['days', locale === 'tr' ? 'GÜN' : 'DAYS'], ['hours', locale === 'tr' ? 'SAAT' : 'HOURS'], ['minutes', locale === 'tr' ? 'DAKİKA' : 'MIN'], ['seconds', locale === 'tr' ? 'SANİYE' : 'SEC']] as const).map(([key, label]) => <div key={key}><strong>{String(countdown[key]).padStart(2, '0')}</strong><small>{label}</small></div>)}</div></> : <div className="cosmic-capsule-message">{message?.trim() || (locale === 'tr' ? 'Bu kapsüle henüz bir mesaj eklenmemiş.' : 'No message has been added to this capsule yet.')}</div>}
      <div className="cosmic-capsule-seal">{locked ? (locale === 'tr' ? 'ZAMANI GELİNCE AÇILACAK' : 'OPENS AT ITS TIME') : (locale === 'tr' ? 'SANA SAKLANDI' : 'KEPT FOR YOU')}</div>
    </section>
  );
}
'@

# Cosmic interaction: a genuine hold gesture drives the DNA strands into their exact shared centre.
$cosmic = $files['src/components/universe/cosmic-timeline.tsx']
$cosmicImportNew = @'
import type { UniverseConfig, UniverseMemory } from '@/types/universe';
import { CosmicSkyPanel, CosmicTimeCapsulePanel } from '@/components/universe/cosmic-specials';
'@
$cosmic = Replace-Exactly $cosmic "import type { UniverseConfig, UniverseMemory } from '@/types/universe';" $cosmicImportNew 1 'Cosmic specials import'
$cosmicMergeStateNew = @'
  const [photoFailed, setPhotoFailed] = useState(false);
  const mergeHoldRef = useRef(false);
  const [isHoldingMerge, setIsHoldingMerge] = useState(false);
  const [mergeComplete, setMergeComplete] = useState(false);

  useEffect(() => {
    const onMergeComplete = () => {
      mergeHoldRef.current = false;
      setIsHoldingMerge(false);
      setMergeComplete(true);
    };
    window.addEventListener('universe:merge-complete', onMergeComplete);
    return () => window.removeEventListener('universe:merge-complete', onMergeComplete);
  }, []);
'@
$cosmic = Replace-Exactly $cosmic '  const [photoFailed, setPhotoFailed] = useState(false);' $cosmicMergeStateNew 1 'Cosmic merge state and completion listener'
$cosmicMergeAnimationState = @'
    const clock = new THREE.Clock();
    // PU_COSMIC_HOLD_TO_MERGE_V1: charge the DNA convergence from the user's press-and-hold gesture.
    let mergeHoldDuration = 0;
    let mergeLocked = false;
    let mergeFlashAt = -100;
'@
$cosmic = Replace-Exactly $cosmic '    const clock = new THREE.Clock();' $cosmicMergeAnimationState 1 'Cosmic merge animation state'
$cosmicMergeHeightNew = @'
      const naturalRiseY = -2.8 + Math.min(riseProgress / mergeProgress, 1) * 4.42;
      if (!mergeLocked) {
        mergeHoldDuration = mergeHoldRef.current
          ? Math.min(2.5, mergeHoldDuration + delta)
          : Math.max(0, mergeHoldDuration - delta * 1.2);
        if (mergeHoldDuration >= 2.48) {
          mergeLocked = true;
          mergeFlashAt = time;
          window.dispatchEvent(new Event('universe:merge-complete'));
        }
      }
      const holdMergeEase = mergeLocked ? 1 : THREE.MathUtils.smoothstep(mergeHoldDuration, 0.04, 2.48);
      const riseY = THREE.MathUtils.lerp(naturalRiseY, 1.62, holdMergeEase);
'@
$cosmic = Replace-Exactly $cosmic '      const riseY = -2.8 + Math.min(riseProgress / mergeProgress, 1) * 4.42;' $cosmicMergeHeightNew 1 'Interactive helix convergence height'
$cosmic = Replace-Exactly $cosmic `
  '      const mergeEase = THREE.MathUtils.smoothstep(riseProgress, 0.78, mergeProgress);' `
  '      const mergeEase = Math.max(THREE.MathUtils.smoothstep(riseProgress, 0.84, 0.98) * 0.14, holdMergeEase);' 1 'Interactive helix radius convergence'
$cosmic = Replace-Exactly $cosmic `
  '          const pastRadius = helixRadius * pastEntry * (1 - pastMerge);' `
  '          const pastRadius = helixRadius * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);' 1 'Collapsing helix trail radius'
$cosmic = Replace-Exactly $cosmic `
  '          const pastDepth = helixDepth * pastEntry * (1 - pastMerge);' `
  '          const pastDepth = helixDepth * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);' 1 'Collapsing helix trail depth'
$cosmic = Replace-Exactly $cosmic `
  '          const pastCenterZ = helixCenterZBase * (1 - pastMerge);' `
  '          const pastCenterZ = helixCenterZBase * (1 - pastMerge) * (1 - holdMergeEase);' 1 'Collapsing helix trail centre'
$cosmic = Replace-Exactly $cosmic `
  '        const pastRadius = helixRadius * pastEntry * (1 - pastMerge);' `
  '        const pastRadius = helixRadius * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);' 1 'Collapsing connector radius'
$cosmic = Replace-Exactly $cosmic `
  '          const pastY = -2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42;' `
  '          const pastY = THREE.MathUtils.lerp(-2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42, 1.62, holdMergeEase);' 1 'Collapsing helix trail height'
$cosmic = Replace-Exactly $cosmic `
  '        const rungY = -2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42;' `
  '        const rungY = THREE.MathUtils.lerp(-2.8 + Math.min(pastProgress / mergeProgress, 1) * 4.42, 1.62, holdMergeEase);' 1 'Collapsing connector height'
$cosmic = Replace-Exactly $cosmic `
  '        const pastDepth = helixDepth * pastEntry * (1 - pastMerge);' `
  '        const pastDepth = helixDepth * pastEntry * (1 - pastMerge) * (1 - holdMergeEase);' 1 'Collapsing connector depth'
$cosmic = Replace-Exactly $cosmic `
  '        const pastCenterZ = helixCenterZBase * (1 - pastMerge);' `
  '        const pastCenterZ = helixCenterZBase * (1 - pastMerge) * (1 - holdMergeEase);' 1 'Collapsing connector centre'
$cosmic = Replace-Exactly $cosmic `
  '      const mergeFlashPulse = Math.exp(-Math.pow((riseProgress - mergeProgress) / 0.012, 2));' `
  '      const mergeFlashPulse = mergeLocked ? Math.exp(-Math.max(0, time - mergeFlashAt) / 0.18) : 0;' 1 'Hold-triggered convergence flash'
$cosmicMergeUiNew = @'
        <div className="universe-hint">{universe.scrollHint}<span>⌄</span></div>
        {started && !mergeComplete ? (
          <div className={`universe-merge-control ${isHoldingMerge ? 'is-holding' : ''}`}>
            <button type="button" className="universe-merge-hold-button" aria-pressed={isHoldingMerge}
              onPointerDown={(event) => { event.preventDefault(); mergeHoldRef.current = true; setIsHoldingMerge(true); try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* optional capture */ } }}
              onPointerUp={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onPointerCancel={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onLostPointerCapture={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onKeyDown={(event) => { if (event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); mergeHoldRef.current = true; setIsHoldingMerge(true); } }}
              onKeyUp={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onBlur={() => { mergeHoldRef.current = false; setIsHoldingMerge(false); }}
              onContextMenu={(event) => event.preventDefault()}>
              <span className="universe-merge-hold-fill" />
              <span className="universe-merge-hold-label">{isHoldingMerge ? (universe.locale === 'tr' ? 'Birleşme başlıyor…' : 'Drawing together…') : (universe.locale === 'tr' ? 'İki yıldızı birleştirmek için basılı tut' : 'Press and hold to bring the stars together')}</span>
              <span className="universe-merge-hold-symbol">✦</span>
            </button>
            <small>{universe.locale === 'tr' ? 'Bırakmadan birkaç saniye bekle.' : 'Keep holding for a few seconds.'}</small>
          </div>
        ) : null}
        {mergeComplete ? (
          <section className="universe-special-reveals" aria-live="polite">
            <div className="universe-special-reveal-heading"><span>✦ {universe.locale === 'tr' ? 'İKİ YOL, TEK IŞIK' : 'TWO PATHS, ONE LIGHT'}</span>
              <p>{universe.cosmicMergeMessage?.trim() || (universe.locale === 'tr' ? 'Bazen bütün yollar, olması gereken yerde birleşir.' : 'Sometimes every path finds its way to where it belongs.')}</p>
            </div>
            {universe.skyEventAt && universe.skyLocation?.trim() && universe.skyLatitude != null && universe.skyLongitude != null ? (
              <CosmicSkyPanel eventAt={universe.skyEventAt} location={universe.skyLocation} latitude={universe.skyLatitude} longitude={universe.skyLongitude} locale={universe.locale} />
            ) : <div className="universe-special-empty">{universe.locale === 'tr' ? 'Tanıştığınız gecenin gökyüzünü görmek için Studio’da tarih, şehir ve koordinatları ekleyin.' : 'Add the date, city and coordinates in Studio to reveal the sky from that night.'}</div>}
            {universe.capsuleTitle || universe.capsuleMessage || universe.capsuleUnlockAt ? <CosmicTimeCapsulePanel unlockAt={universe.capsuleUnlockAt} title={universe.capsuleTitle} message={universe.capsuleMessage} locale={universe.locale} /> : null}
          </section>
        ) : null}
'@
$cosmic = Replace-Exactly $cosmic '        <div className="universe-hint">{universe.scrollHint}<span>⌄</span></div>' $cosmicMergeUiNew 1 'Cosmic merge, sky and capsule experience UI'
$files['src/components/universe/cosmic-timeline.tsx'] = $cosmic

# Premium, restrained visual treatment for the interaction and reveal panels.
$cssAddition = @'

/* PROJECT UNIVERSE — COSMIC STORY FEATURES V1 */
.studio-cosmic-features { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; margin:22px 0 26px; padding:23px; border:1px solid rgba(231,201,140,.16); border-radius:4px; background:radial-gradient(ellipse at 8% 0%,rgba(130,103,159,.12),transparent 48%),linear-gradient(145deg,rgba(255,255,255,.025),rgba(255,255,255,.008)); }
.studio-cosmic-features-heading { grid-column:1/-1; display:flex; flex-direction:column; gap:6px; padding-bottom:12px; border-bottom:1px solid rgba(231,201,140,.12); }
.studio-cosmic-features-heading>span { color:#c6a779; font-size:8px; letter-spacing:.22em; }
.studio-cosmic-features-heading>strong { color:#f0e4d2; font:400 25px 'Cormorant Garamond',serif; }
.studio-cosmic-features-heading>small,.studio-cosmic-features .studio-field small { color:#918982; font-size:9px; line-height:1.7; }
.studio-cosmic-features .studio-field-wide { grid-column:1/-1; }
.studio-cosmic-divider { grid-column:1/-1; height:1px; background:rgba(231,201,140,.13); }
.universe-merge-control { position:absolute; z-index:7; left:50%; bottom:clamp(142px,21vh,205px); width:min(390px,calc(100vw - 36px)); transform:translateX(-50%); text-align:center; pointer-events:auto; }
.universe-merge-hold-button { position:relative; isolation:isolate; display:flex; width:100%; min-height:54px; align-items:center; justify-content:center; gap:12px; overflow:hidden; border:1px solid rgba(231,201,140,.52); border-radius:999px; padding:12px 19px; color:#f3e6cf; background:linear-gradient(115deg,rgba(19,17,29,.9),rgba(27,21,34,.82)); box-shadow:0 12px 44px rgba(0,0,0,.34),inset 0 0 24px rgba(231,201,140,.035); backdrop-filter:blur(18px); cursor:pointer; touch-action:none; user-select:none; -webkit-user-select:none; transition:border-color .25s,box-shadow .25s,transform .25s; }
.universe-merge-hold-button:hover,.universe-merge-control.is-holding .universe-merge-hold-button { border-color:rgba(255,231,190,.9); box-shadow:0 0 36px rgba(231,201,140,.2),0 16px 48px rgba(0,0,0,.4),inset 0 0 24px rgba(231,201,140,.07); }
.universe-merge-control.is-holding .universe-merge-hold-button { transform:scale(.985); }
.universe-merge-hold-fill { position:absolute; z-index:-1; inset:0 auto 0 0; width:0; background:linear-gradient(90deg,rgba(150,119,183,.22),rgba(231,201,140,.28)); }
.universe-merge-control.is-holding .universe-merge-hold-fill { animation:universe-merge-charge 2.5s linear forwards; }
.universe-merge-hold-label { font-size:9px; letter-spacing:.08em; }
.universe-merge-hold-symbol { color:#f4dcae; font-size:15px; text-shadow:0 0 15px rgba(255,225,170,.65); }
.universe-merge-control>small { display:block; margin-top:9px; color:rgba(232,220,199,.52); font-size:8px; letter-spacing:.1em; }
@keyframes universe-merge-charge { from{width:0} to{width:100%} }
.universe-special-reveals { position:absolute; z-index:8; top:31%; left:50%; transform:translateX(-50%); width:min(820px,calc(100vw - 30px)); max-height:59vh; overflow:auto; padding:20px; border:1px solid rgba(231,201,140,.25); border-radius:18px; background:linear-gradient(145deg,rgba(14,14,24,.91),rgba(7,8,15,.88)); box-shadow:0 28px 110px rgba(0,0,0,.55),inset 0 0 40px rgba(231,201,140,.025); backdrop-filter:blur(24px); pointer-events:auto; animation:universe-special-enter .8s cubic-bezier(.18,.72,.2,1) both; }
@keyframes universe-special-enter { from{opacity:0;transform:translate(-50%,18px) scale(.985)} to{opacity:1;transform:translate(-50%,0) scale(1)} }
.universe-special-reveal-heading { padding:2px 4px 14px; text-align:center; }
.universe-special-reveal-heading>span { color:#e4c998; font-size:7px; letter-spacing:.26em; }
.universe-special-reveal-heading>p { max-width:620px; margin:8px auto 0; color:#f0e4d1; font:italic 21px/1.3 'Cormorant Garamond',serif; }
.universe-special-empty { margin-top:12px; padding:18px; border:1px dashed rgba(231,201,140,.22); color:rgba(239,230,216,.66); font-size:10px; line-height:1.8; text-align:center; }
.cosmic-sky-panel { padding:15px; border:1px solid rgba(231,201,140,.15); border-radius:12px; background:radial-gradient(ellipse at 12% 0%,rgba(130,103,159,.13),transparent 46%),rgba(255,255,255,.018); }
.cosmic-special-kicker { color:#c9ad82; font-size:7px; letter-spacing:.25em; }
.cosmic-sky-heading { display:flex; align-items:center; justify-content:space-between; gap:15px; margin:8px 0 12px; }
.cosmic-sky-heading h3,.cosmic-capsule-panel h3 { margin:0; color:#f0e6d7; font:400 25px/1.05 'Cormorant Garamond',serif; }
.cosmic-sky-heading p { margin:6px 0 0; color:rgba(235,224,207,.55); font-size:8px; }
.cosmic-moon-summary { display:flex; align-items:center; gap:9px; flex-shrink:0; }
.cosmic-moon-summary>span:last-child { display:flex; flex-direction:column; gap:4px; }
.cosmic-moon-summary strong { color:#eee0c9; font-size:8px; font-weight:500; }
.cosmic-moon-summary small { color:rgba(235,224,207,.5); font-size:7px; }
.cosmic-moon-disc { width:31px; height:31px; display:block; border-radius:50%; background:radial-gradient(circle at 38% 34%,#fff3d8,#c9b89b 72%,#746a62); box-shadow:0 0 22px rgba(231,201,140,.19); position:relative; overflow:hidden; }
.cosmic-moon-disc:after { content:''; position:absolute; inset:-2px; border-radius:50%; background:#111522; opacity:.88; transform:translateX(-11px); }
.cosmic-moon-disc[data-phase="0"] { background:#171b28; box-shadow:none; }
.cosmic-moon-disc[data-phase="1"]:after { transform:translateX(-17px); }
.cosmic-moon-disc[data-phase="2"]:after { inset:0 50% 0 0; border-radius:50% 0 0 50%; transform:none; }
.cosmic-moon-disc[data-phase="3"]:after { transform:translateX(-24px); }
.cosmic-moon-disc[data-phase="4"]:after { display:none; }
.cosmic-moon-disc[data-phase="5"]:after { transform:translateX(24px); }
.cosmic-moon-disc[data-phase="6"]:after { inset:0 0 0 50%; border-radius:0 50% 50% 0; transform:none; }
.cosmic-moon-disc[data-phase="7"]:after { transform:translateX(17px); }
.cosmic-sky-chart-wrap { overflow:hidden; border:1px solid rgba(231,201,140,.11); border-radius:13px; background:#080a13; }
.cosmic-sky-chart { display:block; width:100%; max-height:220px; }
.cosmic-chart-direction { fill:rgba(224,202,166,.55); font-size:7px; letter-spacing:2px; }
.cosmic-star-label { fill:rgba(245,229,200,.68); font:6px Arial,sans-serif; }
.cosmic-sky-chart-caption { padding:8px 11px 9px; color:rgba(224,214,196,.48); font-size:7px; letter-spacing:.08em; }
.cosmic-sky-footnote { margin:10px 0 0; color:rgba(224,214,196,.44); font-size:7px; line-height:1.7; }
.cosmic-capsule-panel { position:relative; overflow:hidden; margin-top:12px; padding:17px 18px 14px; border:1px solid rgba(231,201,140,.19); border-radius:12px; background:radial-gradient(ellipse at 88% 0%,rgba(169,130,175,.12),transparent 44%),linear-gradient(120deg,rgba(231,201,140,.045),rgba(255,255,255,.012)); }
.cosmic-capsule-mark { position:absolute; top:10px; right:17px; color:rgba(231,201,140,.55); font-size:23px; }
.cosmic-capsule-panel h3 { margin-top:8px; }
.cosmic-capsule-panel>p { max-width:540px; margin:8px 0 0; color:rgba(239,230,216,.62); font-size:9px; line-height:1.75; }
.cosmic-countdown { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; max-width:430px; margin:15px 0 8px; }
.cosmic-countdown>div { display:flex; flex-direction:column; align-items:center; padding:10px 4px 8px; border:1px solid rgba(231,201,140,.12); border-radius:7px; background:rgba(5,7,13,.4); }
.cosmic-countdown strong { color:#f2dfbe; font:400 25px 'Cormorant Garamond',serif; font-variant-numeric:tabular-nums; }
.cosmic-countdown small { margin-top:2px; color:rgba(230,216,192,.46); font-size:6px; letter-spacing:.13em; }
.cosmic-capsule-message { margin-top:12px; white-space:pre-wrap; color:#eee2cf; font:400 14px/1.85 'Cormorant Garamond',serif; }
.cosmic-capsule-seal { margin-top:12px; padding-top:9px; border-top:1px solid rgba(231,201,140,.1); color:rgba(213,188,146,.6); font-size:6px; letter-spacing:.22em; }
@media(max-width:650px) {
  .universe-merge-control { bottom:145px; }
  .universe-merge-hold-button { min-height:49px; padding:11px 13px; }
  .universe-merge-hold-label { font-size:8px; }
  .universe-special-reveals { top:auto; bottom:132px; max-height:55vh; padding:12px; border-radius:14px; }
  .universe-special-reveal-heading>p { font-size:18px; }
  .cosmic-sky-panel { padding:11px; }
  .cosmic-sky-heading { align-items:flex-start; }
  .cosmic-sky-heading h3,.cosmic-capsule-panel h3 { font-size:21px; }
  .cosmic-moon-summary { gap:6px; }
  .cosmic-moon-disc { width:25px; height:25px; }
  .cosmic-sky-chart { min-height:150px; }
  .cosmic-capsule-panel { padding:14px; }
  .studio-cosmic-features { grid-template-columns:1fr; padding:15px; }
  .studio-cosmic-features .studio-field-wide { grid-column:auto; }
}
@media(prefers-reduced-motion:reduce) {
  .universe-merge-control.is-holding .universe-merge-hold-fill,.universe-special-reveals { animation:none!important; }
}
'@
$files['src/app/globals.css'] = $files['src/app/globals.css'].TrimEnd() + "`n" + $cssAddition + "`n"

# Migration: owner-only write RPC; public reads return capsule text only after unlock time.
$migration = @'
-- Project Universe 0015: Cosmic Timeline interactive reunion, historical sky and time capsule.
-- Run once after 0014_birthday_content_and_save.sql.
BEGIN;

ALTER TABLE public.universes
  ADD COLUMN IF NOT EXISTS cosmic_merge_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sky_event_at timestamptz,
  ADD COLUMN IF NOT EXISTS sky_location text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sky_latitude double precision,
  ADD COLUMN IF NOT EXISTS sky_longitude double precision,
  ADD COLUMN IF NOT EXISTS capsule_title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS capsule_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS capsule_unlock_at timestamptz;

DO $constraints$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'universes_sky_latitude_check' AND conrelid = 'public.universes'::regclass) THEN
    ALTER TABLE public.universes ADD CONSTRAINT universes_sky_latitude_check CHECK (sky_latitude IS NULL OR sky_latitude BETWEEN -90 AND 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'universes_sky_longitude_check' AND conrelid = 'public.universes'::regclass) THEN
    ALTER TABLE public.universes ADD CONSTRAINT universes_sky_longitude_check CHECK (sky_longitude IS NULL OR sky_longitude BETWEEN -180 AND 180);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'universes_sky_coordinates_pair_check' AND conrelid = 'public.universes'::regclass) THEN
    ALTER TABLE public.universes ADD CONSTRAINT universes_sky_coordinates_pair_check CHECK ((sky_latitude IS NULL AND sky_longitude IS NULL) OR (sky_latitude IS NOT NULL AND sky_longitude IS NOT NULL));
  END IF;
END;
$constraints$;

-- Customer content can only be written by its owner while the universe is still a draft.
CREATE OR REPLACE FUNCTION public.save_cosmic_features(
  p_universe_id uuid,
  p_cosmic_merge_message text,
  p_sky_event_at timestamptz,
  p_sky_location text,
  p_sky_latitude double precision,
  p_sky_longitude double precision,
  p_capsule_title text,
  p_capsule_message text,
  p_capsule_unlock_at timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := auth.uid();
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.' USING errcode = '28000';
  END IF;
  IF pg_catalog.length(coalesce(p_cosmic_merge_message, '')) > 500 THEN
    RAISE EXCEPTION 'Birleşme mesajı en fazla 500 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_sky_location, '')) > 120 THEN
    RAISE EXCEPTION 'Şehir adı en fazla 120 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF (p_sky_latitude IS NULL) <> (p_sky_longitude IS NULL) THEN
    RAISE EXCEPTION 'Gökyüzü hesabı için enlem ve boylam birlikte girilmeli.' USING errcode = '22023';
  END IF;
  IF p_sky_latitude IS NOT NULL AND (p_sky_latitude < -90 OR p_sky_latitude > 90 OR p_sky_longitude < -180 OR p_sky_longitude > 180) THEN
    RAISE EXCEPTION 'Gökyüzü koordinatları geçersiz.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_capsule_title, '')) > 120 THEN
    RAISE EXCEPTION 'Zaman kapsülü başlığı en fazla 120 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_capsule_message, '')) > 4000 THEN
    RAISE EXCEPTION 'Zaman kapsülü mesajı en fazla 4000 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF p_capsule_unlock_at IS NOT NULL AND pg_catalog.length(pg_catalog.btrim(coalesce(p_capsule_message, ''))) = 0 THEN
    RAISE EXCEPTION 'Açılma tarihi belirlenen kapsüle bir mesaj yazmalısınız.' USING errcode = '22023';
  END IF;

  UPDATE public.universes
  SET cosmic_merge_message = coalesce(p_cosmic_merge_message, ''),
      sky_event_at = p_sky_event_at,
      sky_location = coalesce(p_sky_location, ''),
      sky_latitude = p_sky_latitude,
      sky_longitude = p_sky_longitude,
      capsule_title = coalesce(p_capsule_title, ''),
      capsule_message = coalesce(p_capsule_message, ''),
      capsule_unlock_at = p_capsule_unlock_at
  WHERE id = p_universe_id
    AND owner_id = v_owner_id
    AND status = 'draft';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Taslak bulunamadı veya düzenleme yetkiniz yok.' USING errcode = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_cosmic_features(uuid, text, timestamptz, text, double precision, double precision, text, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_cosmic_features(uuid, text, timestamptz, text, double precision, double precision, text, text, timestamptz) TO authenticated;

-- Extend the narrow public JSON read functions. A locked capsule's private body is
-- deliberately returned as NULL until its release time; it cannot be read early
-- from the anonymous RPC response.
DO $read_functions$
DECLARE
  v_signature text;
  v_definition text;
  v_anchor text := '''birthday_letter'', u.birthday_letter,';
  v_marker text := '''cosmic_merge_message'', u.cosmic_merge_message,';
  v_replacement text := v_anchor || E'\n    ''cosmic_merge_message'', u.cosmic_merge_message,\n    ''sky_event_at'', u.sky_event_at,\n    ''sky_location'', u.sky_location,\n    ''sky_latitude'', u.sky_latitude,\n    ''sky_longitude'', u.sky_longitude,\n    ''capsule_title'', u.capsule_title,\n    ''capsule_message'', CASE WHEN u.capsule_unlock_at IS NULL OR u.capsule_unlock_at <= now() THEN u.capsule_message ELSE NULL END,\n    ''capsule_unlock_at'', u.capsule_unlock_at,';
  v_signatures text[] := ARRAY[
    'public.get_unlisted_universe_by_slug(text)',
    'public.get_universe_by_slug(text,text)'
  ];
  v_found integer := 0;
BEGIN
  FOREACH v_signature IN ARRAY v_signatures LOOP
    IF pg_catalog.to_regprocedure(v_signature) IS NULL THEN
      CONTINUE;
    END IF;
    v_found := v_found + 1;
    v_definition := pg_catalog.pg_get_functiondef(v_signature::regprocedure);
    IF pg_catalog.strpos(v_definition, v_marker) > 0 THEN
      RAISE NOTICE '% already returns Cosmic Timeline feature fields.', v_signature;
    ELSE
      IF (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, ''))) / pg_catalog.length(v_anchor) <> 1 THEN
        RAISE EXCEPTION 'Could not find exactly one birthday_letter JSON field in %; no read function change was applied.', v_signature;
      END IF;
      v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
      EXECUTE v_definition;
    END IF;
  END LOOP;
  IF v_found = 0 THEN
    RAISE EXCEPTION 'No supported public universe read function was found.';
  END IF;
END;
$read_functions$;

COMMIT;
'@
$files['supabase/migrations/0015_cosmic_story_features.sql'] = $migration

# Verify critical markers before writing.
if (-not $files['src/components/universe/cosmic-timeline.tsx'].Contains('PU_COSMIC_HOLD_TO_MERGE_V1')) { throw 'Hold-to-merge animation marker missing.' }
if (-not $files['src/components/universe/cosmic-timeline.tsx'].Contains('const holdMergeEase =')) { throw 'Hold-to-merge progress calculation missing.' }
if (-not $files['src/components/universe/cosmic-timeline.tsx'].Contains('const pastY = THREE.MathUtils.lerp')) { throw 'Helix trail convergence missing.' }
if (-not $files['src/components/universe/cosmic-timeline.tsx'].Contains('universe:merge-complete')) { throw 'Merge completion event missing.' }
if (-not $files['src/components/universe/cosmic-timeline.tsx'].Contains('CosmicSkyPanel')) { throw 'Sky panel integration missing.' }
if (-not $files['src/components/studio/universe-studio.tsx'].Contains("save_cosmic_features")) { throw 'Cosmic save RPC call missing.' }
if (-not $migration.Contains("capsule_unlock_at <= now() THEN u.capsule_message ELSE NULL")) { throw 'Locked capsule protection missing.' }

# Backup then write the complete feature set.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $projectRoot "backups\cosmic-complete-v1-$stamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
$backupTargets = $required + @('src/components/universe/cosmic-specials.tsx')
foreach ($file in $backupTargets) {
  $source = Get-ProjectPath $file
  if (Test-Path -LiteralPath $source) {
    $destination = Join-Path $backupRoot ($file -replace '/', '__')
    Copy-Item -LiteralPath $source -Destination $destination -Force
  }
}
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
foreach ($file in $files.Keys) {
  $destination = Get-ProjectPath $file
  $parent = Split-Path -Parent $destination
  if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
  [System.IO.File]::WriteAllText($destination, [string]$files[$file], $utf8NoBom)
}
Write-Host "Cosmic Story Feature Pack V1 dosyalara uygulandi." -ForegroundColor Green
Write-Host "Yedek klasoru: $backupRoot" -ForegroundColor Yellow
Write-Host "Yeni bileşen: src/components/universe/cosmic-specials.tsx"
Write-Host "Yeni migration: supabase/migrations/0015_cosmic_story_features.sql"

Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw "TypeScript kontrolu basarisiz. Yedek: $backupRoot" }

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Production build basarisiz. Yedek: $backupRoot" }

Write-Host "`nTamamlandi: Basili Tut-Birlestir, gecmis gokyuzu ve zaman kapsulu kodu eklendi." -ForegroundColor Green
Write-Host "Sonraki adim: Supabase SQL Editor'de 0015_cosmic_story_features.sql dosyasini calistir." -ForegroundColor Yellow
