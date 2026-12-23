$ErrorActionPreference = 'Stop'
$projectRoot = (Get-Location).Path
$expectedBranch = 'design/universe-redesign'
$branch = (& git branch --show-current 2>$null | Out-String).Trim()
if ($branch -ne $expectedBranch) {
  throw "Guvenlik icin durduruldu. Beklenen dal: $expectedBranch; mevcut dal: $branch"
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
function Get-ProjectPath([string]$relativePath) {
  return Join-Path $projectRoot ($relativePath -replace '/', '\')
}
function Read-ProjectFile([string]$relativePath) {
  $path = Get-ProjectPath $relativePath
  if (-not (Test-Path -LiteralPath $path)) { throw "Dosya bulunamadi: $relativePath" }
  return [System.IO.File]::ReadAllText($path)
}
function Replace-Exactly([string]$content, [string]$oldText, [string]$newText, [int]$expectedCount, [string]$description) {
  $lineEnding = if ($content.Contains("`r`n")) { "`r`n" } else { "`n" }
  $normalizedContent = $content.Replace("`r`n", "`n")
  $normalizedOld = $oldText.Replace("`r`n", "`n")
  $normalizedNew = $newText.Replace("`r`n", "`n")
  $count = ([regex]::Matches($normalizedContent, [regex]::Escape($normalizedOld))).Count
  if ($count -ne $expectedCount) {
    throw "$description icin beklenen $expectedCount eslesme bulundu; bulunan: $count. Dosyalar degistirilmedi."
  }
  $result = $normalizedContent.Replace($normalizedOld, $normalizedNew)
  if ($lineEnding -eq "`r`n") { $result = $result.Replace("`n", "`r`n") }
  return $result
}

$required = @(
  'src/types/universe.ts',
  'src/types/database.ts',
  'src/lib/universe/demo-data.ts',
  'src/lib/universe/repository.ts',
  'src/components/studio/universe-studio.tsx',
  'src/components/universe/birthday-page.tsx',
  'src/app/globals.css'
)
foreach ($file in $required) {
  if (-not (Test-Path -LiteralPath (Get-ProjectPath $file))) { throw "Gerekli dosya bulunamadi: $file" }
}
if (Test-Path -LiteralPath (Get-ProjectPath 'supabase/migrations/0014_birthday_content_and_save.sql')) {
  throw '0014 migration dosyasi zaten var. Tekrar yazilmadi.'
}
if ((Read-ProjectFile 'src/types/universe.ts').Contains('birthdayMessage')) {
  throw 'Dogum gunu metin alanlari zaten eklenmis gorunuyor. Tekrar uygulanmadi.'
}
if (-not (Test-Path -LiteralPath (Get-ProjectPath 'supabase/migrations/0013_birthday_page_experience.sql'))) {
  throw '0013_birthday_page_experience.sql bulunamadi. Once V2 migration dosyasinin projede oldugunu dogrula.'
}
if (-not (Read-ProjectFile 'supabase/migrations/0013_birthday_page_experience.sql').Contains('birthday-page')) {
  throw '0013 migration icerigi beklenen dogum gunu deneyimini icermiyor.'
}
if (-not (Read-ProjectFile 'src/app/globals.css').Contains('PROJECT UNIVERSE — REDESIGN V2')) {
  throw 'Redesign V2 CSS isareti bulunamadi. Yanlis proje surumunde islem durduruldu.'
}

# Build every source edit in memory first. If an anchor is unexpected, nothing is written.
$files = @{}
foreach ($file in $required) { $files[$file] = Read-ProjectFile $file }

$files['src/types/universe.ts'] = Replace-Exactly $files['src/types/universe.ts'] `
  '  meetingCaption: string;' `
  "  meetingCaption: string;`n  birthdayMessage?: string;`n  birthdayLetter?: string;" 1 'UniverseConfig birthday fields'

$files['src/types/database.ts'] = Replace-Exactly $files['src/types/database.ts'] `
  'meeting_date: string; meeting_caption: string;' `
  'meeting_date: string; meeting_caption: string; birthday_message: string; birthday_letter: string;' 1 'Database birthday row fields'
$files['src/types/database.ts'] = Replace-Exactly $files['src/types/database.ts'] `
  'meeting_date?: string; meeting_caption?: string;' `
  'meeting_date?: string; meeting_caption?: string; birthday_message?: string; birthday_letter?: string;' 1 'Database birthday insert fields'
$files['src/types/database.ts'] = Replace-Exactly $files['src/types/database.ts'] `
  '      save_universe_draft: { Args: { p_universe_id: string | null; p_universe_data: Json; p_memories: Json }; Returns: string };' `
  "      save_birthday_content: { Args: { p_universe_id: string; p_message: string; p_letter: string }; Returns: undefined };`n      save_universe_draft: { Args: { p_universe_id: string | null; p_universe_data: Json; p_memories: Json }; Returns: string };" 1 'Database birthday save RPC type'

$files['src/lib/universe/demo-data.ts'] = Replace-Exactly $files['src/lib/universe/demo-data.ts'] `
  "  meetingCaption: 'Nice güzel yaşlara, birlikte biriktireceğimiz anılara.'," `
  "  meetingCaption: 'Nice güzel yaşlara, birlikte biriktireceğimiz anılara.',`n  birthdayMessage: 'Bugün, senin varlığınla güzelleşen bütün anları kutlamak için güzel bir sebep. İyi ki varsın.',`n  birthdayLetter: 'Yeni yaşın sana sağlık, huzur, bolca kahkaha ve kalbinden geçen güzellikleri getirsin. Kendinle gurur duyacağın, sevildiğini her gün hissedeceğin ve hayallerine biraz daha yaklaştığın bir yıl olsun.'," 1 'Birthday demo copy'

$files['src/lib/universe/repository.ts'] = Replace-Exactly $files['src/lib/universe/repository.ts'] `
  '  meeting_caption: string;' `
  "  meeting_caption: string;`n  birthday_message: string;`n  birthday_letter: string;" 1 'Public payload birthday fields'
$files['src/lib/universe/repository.ts'] = Replace-Exactly $files['src/lib/universe/repository.ts'] `
  '    meetingCaption: record.meeting_caption,' `
  "    meetingCaption: record.meeting_caption,`n    birthdayMessage: record.birthday_message ?? '',`n    birthdayLetter: record.birthday_letter ?? ''," 1 'Public universe birthday field mapping'

$files['src/components/studio/universe-studio.tsx'] = Replace-Exactly $files['src/components/studio/universe-studio.tsx'] `
  '            meetingCaption: row.meeting_caption,' `
  "            meetingCaption: row.meeting_caption,`n            birthdayMessage: row.birthday_message ?? '',`n            birthdayLetter: row.birthday_letter ?? ''," 1 'Studio cloud load birthday fields'
$files['src/components/studio/universe-studio.tsx'] = Replace-Exactly $files['src/components/studio/universe-studio.tsx'] `
  "        meeting_caption: universe.meetingCaption," `
  "        meeting_caption: universe.meetingCaption,`n        birthday_message: universe.birthdayMessage ?? '',`n        birthday_letter: universe.birthdayLetter ?? ''," 1 'Studio draft payload birthday fields'
$oldBirthdaySave = "      if (typeof savedId !== 'string') throw new Error('Bulut kaydı tamamlandı ancak evren kimliği alınamadı.');`n`n      if (universe.accessMode === 'password') {"
$newBirthdaySave = @'
      if (typeof savedId !== 'string') throw new Error('Bulut kaydı tamamlandı ancak evren kimliği alınamadı.');

      if (universe.experience === 'birthday-page' || universe.birthdayMessage || universe.birthdayLetter) {
        const { error: birthdayContentError } = await supabase.rpc('save_birthday_content', {
          p_universe_id: savedId,
          p_message: universe.birthdayMessage ?? '',
          p_letter: universe.birthdayLetter ?? '',
        });
        if (birthdayContentError) throw birthdayContentError;
      }

      if (universe.accessMode === 'password') {
'@
$files['src/components/studio/universe-studio.tsx'] = Replace-Exactly $files['src/components/studio/universe-studio.tsx'] $oldBirthdaySave $newBirthdaySave 1 'Studio birthday copy persistence call'
$files['src/components/studio/universe-studio.tsx'] = Replace-Exactly $files['src/components/studio/universe-studio.tsx'] `
  "            meetingCaption: 'Nice güzel yaşlara, birlikte biriktireceğimiz anılara.',`n            memoriesLabel: 'GÜZEL ANILARIMIZ'," `
  "            meetingCaption: 'Nice güzel yaşlara, birlikte biriktireceğimiz anılara.',`n            birthdayMessage: 'Bugün, senin varlığınla güzelleşen bütün anları kutlamak için güzel bir sebep. İyi ki varsın.',`n            birthdayLetter: 'Yeni yaşın sana sağlık, huzur, bolca kahkaha ve kalbinden geçen güzellikleri getirsin. Kendinle gurur duyacağın, sevildiğini her gün hissedeceğin ve hayallerine biraz daha yaklaştığın bir yıl olsun.',`n            memoriesLabel: 'GÜZEL ANILARIMIZ'," 1 'Studio birthday starter copy'
$oldBirthdayStudioField = '              <label className="studio-field"><span>Tarihin alt yazısı</span><input value={universe.meetingCaption} maxLength={85} onChange={(event) => updateUniverse(''meetingCaption'', event.target.value)} /></label>'
$newBirthdayStudioFields = @'
              <label className="studio-field"><span>{universe.experience === 'birthday-page' ? 'Kutlama alt yazısı' : 'Tarihin alt yazısı'}</span><input value={universe.meetingCaption} maxLength={85} onChange={(event) => updateUniverse('meetingCaption', event.target.value)} /></label>
              {universe.experience === 'birthday-page' ? (
                <>
                  <div className="studio-birthday-copy-note"><strong>Doğum günü metinleri</strong><span>Açılış mesajını ve mektubu buradan kişiselleştir. Değişiklikler önizlemede görünür ve buluta kaydedilir.</span></div>
                  <label className="studio-field studio-field-wide"><span>Açılışta görünecek özel mesaj</span><textarea rows={4} maxLength={420} value={universe.birthdayMessage ?? ''} onChange={(event) => updateUniverse('birthdayMessage', event.target.value)} /><small>En fazla 420 karakter.</small></label>
                  <label className="studio-field studio-field-wide"><span>Açılabilir doğum günü mektubu</span><textarea rows={6} maxLength={1800} value={universe.birthdayLetter ?? ''} onChange={(event) => updateUniverse('birthdayLetter', event.target.value)} /><small>En fazla 1800 karakter. Mektup, ziyaretçi tarafından açıldığında gösterilir.</small></label>
                </>
              ) : null}
'@
$files['src/components/studio/universe-studio.tsx'] = Replace-Exactly $files['src/components/studio/universe-studio.tsx'] $oldBirthdayStudioField $newBirthdayStudioFields 1 'Studio birthday copy editor fields'

$oldBirthdayWelcome = @'
            <p>{isTr
              ? 'Bu sayfa, güzel anların kaybolup gitmemesi için hazırlandı. Her fotoğraf küçük bir zaman kapsülü; her cümle, yeniden hatırlamak isteyeceğin bir his.'
              : 'This page was made so the good moments never get lost. Every photograph is a little time capsule; every sentence is a feeling worth keeping.'}</p>
'@
$newBirthdayWelcome = @'
            <p>{universe.birthdayMessage?.trim() || (isTr
              ? 'Bu sayfa, güzel anların kaybolup gitmemesi için hazırlandı. Her fotoğraf küçük bir zaman kapsülü; her cümle, yeniden hatırlamak isteyeceğin bir his.'
              : 'This page was made so the good moments never get lost. Every photograph is a little time capsule; every sentence is a feeling worth keeping.')}</p>
'@
$files['src/components/universe/birthday-page.tsx'] = Replace-Exactly $files['src/components/universe/birthday-page.tsx'] $oldBirthdayWelcome $newBirthdayWelcome 1 'Birthday page editable welcome copy'
$oldBirthdayLetter = @'
                <p>{isTr
                  ? 'Yeni yaşın sana içinden geçen güzellikleri, kendinle gurur duyacağın anları ve hiç beklemediğin kadar güzel sürprizleri getirsin. Her yeni gün, kendine biraz daha yaklaşabildiğin; bolca güldüğün, sevildiğini hissettiğin ve hayallerine bir adım daha attığın bir gün olsun.'
                  : 'May this new year bring you the things your heart has been hoping for, moments that make you proud, and surprises more beautiful than you expected. May your days be full of laughter, love, and little steps toward the life you dream of.'}</p>
'@
$newBirthdayLetter = @'
                <p>{universe.birthdayLetter?.trim() || (isTr
                  ? 'Yeni yaşın sana içinden geçen güzellikleri, kendinle gurur duyacağın anları ve hiç beklemediğin kadar güzel sürprizleri getirsin. Her yeni gün, kendine biraz daha yaklaşabildiğin; bolca güldüğün, sevildiğini hissettiğin ve hayallerine bir adım daha attığın bir gün olsun.'
                  : 'May this new year bring you the things your heart has been hoping for, moments that make you proud, and surprises more beautiful than you expected. May your days be full of laughter, love, and little steps toward the life you dream of.')}</p>
'@
$files['src/components/universe/birthday-page.tsx'] = Replace-Exactly $files['src/components/universe/birthday-page.tsx'] $oldBirthdayLetter $newBirthdayLetter 1 'Birthday page editable letter copy'

$cssAddition = @'

/* PROJECT UNIVERSE — BIRTHDAY STUDIO V3 */
.studio-option-art-birthday-page {
  background: radial-gradient(ellipse at 50% 70%,rgba(190,135,132,.2),transparent 55%),linear-gradient(145deg,#19141a,#08090f 72%);
}
.studio-option-art-birthday-page i {
  left: 50%; top: 33px; width: 42px; height: 28px; transform: translateX(-50%);
  border-radius: 5px 5px 8px 8px;
  background: linear-gradient(90deg,#9e6c70,#e7c7b5 45%,#b77e7c);
  box-shadow: inset 0 4px rgba(255,255,255,.28),0 7px 15px rgba(0,0,0,.34);
}
.studio-option-art-birthday-page i::before {
  content: ''; position: absolute; left: -3px; right: -3px; top: -5px; height: 9px;
  border-radius: 50%; background: #f0dfcb; box-shadow: inset 0 -2px rgba(155,112,98,.16);
}
.studio-option-art-birthday-page b {
  left: 50%; bottom: 13px; width: 58px; height: 4px; transform: translateX(-50%);
  border-radius: 50%; background: linear-gradient(90deg,#987b70,#ead7bf,#987b70);
  box-shadow: 0 5px 9px rgba(0,0,0,.4);
}
.studio-option-art-birthday-page em {
  left: 50%; top: 13px; width: 4px; height: 17px; transform: translateX(-50%);
  border-radius: 3px 3px 1px 1px; background: repeating-linear-gradient(180deg,#f0dfc9 0 4px,#b9857d 4px 7px);
}
.studio-option-art-birthday-page em::before {
  content: ''; position: absolute; left: -1px; top: -8px; width: 6px; height: 8px;
  border-radius: 80% 15% 80% 15%; transform: rotate(45deg); background: #ffe5a8;
  box-shadow: 0 0 10px 3px rgba(255,205,122,.4);
}
.studio-experience-option { min-height: 112px; transition: border-color .25s,background .25s,transform .25s,box-shadow .25s; }
.studio-experience-option:hover { transform: translateY(-2px); }
.studio-experience-option:focus-visible,.studio-memory-actions button:focus-visible { outline: 2px solid rgba(231,201,140,.8); outline-offset: 3px; }
.studio-field textarea { min-height: 100px; resize: vertical; line-height: 1.75; }
.studio-birthday-copy-note {
  grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px;
  padding: 15px 17px; border-left: 2px solid rgba(231,201,140,.6);
  background: linear-gradient(100deg,rgba(231,201,140,.075),rgba(231,201,140,.018));
}
.studio-birthday-copy-note strong { color: #e9d5b1; font: 500 18px 'Cormorant Garamond',serif; }
.studio-birthday-copy-note span { color: #9f9894; font-size: 10px; line-height: 1.7; }
.birthday-memory-card:focus-visible,.birthday-open-button:focus-visible,.birthday-letter-button:focus-visible,.birthday-wish button:focus-visible {
  outline: 2px solid rgba(231,201,140,.82); outline-offset: 4px;
}
.birthday-letter-inside { white-space: pre-wrap; }
@media (max-width: 900px) {
  .studio-experience-options { grid-template-columns: 1fr; }
}
@media (max-width: 680px) {
  .studio-birthday-copy-note { padding: 13px 14px; }
  .studio-experience-option { min-height: 96px; grid-template-columns: 78px minmax(0,1fr) 18px; gap: 11px; }
  .studio-option-art { height: 72px; }
}
'@
if ($files['src/app/globals.css'].Contains('PROJECT UNIVERSE — BIRTHDAY STUDIO V3')) {
  throw 'Birthday Studio V3 CSS zaten mevcut. Tekrar uygulanmadi.'
}
$files['src/app/globals.css'] = $files['src/app/globals.css'].TrimEnd() + "`n" + $cssAddition + "`n"

$migration = @'
-- Project Universe 0014: editable birthday copy and complete persistence support.
-- Run after 0013_birthday_page_experience.sql.
BEGIN;

ALTER TABLE public.universes
  ADD COLUMN IF NOT EXISTS birthday_message text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS birthday_letter text NOT NULL DEFAULT '';

-- The V2 experience migration widened the table constraint, but the validated
-- save RPC still had its original three-experience allow-list. Preserve its
-- existing security and validation logic while adding the fourth value.
DO $migration$
DECLARE
  v_definition text;
  v_old_list text := '''cosmic-timeline'', ''cinematic-story'', ''memory-journal''';
  v_new_list text := '''cosmic-timeline'', ''cinematic-story'', ''memory-journal'', ''birthday-page''';
BEGIN
  v_definition := pg_catalog.pg_get_functiondef(
    'public.save_universe_draft(uuid,jsonb,jsonb)'::regprocedure
  );

  IF pg_catalog.strpos(v_definition, v_new_list) > 0 THEN
    RAISE NOTICE 'save_universe_draft already allows birthday-page.';
  ELSE
    IF (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_old_list, ''))) / pg_catalog.length(v_old_list) <> 1 THEN
      RAISE EXCEPTION 'Could not find exactly one expected experience allow-list in save_universe_draft; no function change was applied.';
    END IF;
    v_definition := pg_catalog.replace(v_definition, v_old_list, v_new_list);
    EXECUTE v_definition;
  END IF;
END;
$migration$;

-- Owners can persist birthday copy without receiving direct table-write access.
CREATE OR REPLACE FUNCTION public.save_birthday_content(
  p_universe_id uuid,
  p_message text,
  p_letter text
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
  IF pg_catalog.length(coalesce(p_message, '')) > 420 THEN
    RAISE EXCEPTION 'Doğum günü mesajı en fazla 420 karakter olabilir.' USING errcode = '22023';
  END IF;
  IF pg_catalog.length(coalesce(p_letter, '')) > 1800 THEN
    RAISE EXCEPTION 'Doğum günü mektubu en fazla 1800 karakter olabilir.' USING errcode = '22023';
  END IF;

  UPDATE public.universes
  SET birthday_message = coalesce(p_message, ''),
      birthday_letter = coalesce(p_letter, '')
  WHERE id = p_universe_id
    AND owner_id = v_owner_id
    AND status IN ('draft', 'published');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Evren bulunamadı veya düzenleme yetkiniz yok.' USING errcode = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_birthday_content(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_birthday_content(uuid, text, text) TO authenticated;

-- Include the custom copy in both public read paths (unlisted and password links).
DO $migration$
DECLARE
  v_signature text;
  v_definition text;
  v_anchor text := '''meeting_caption'', u.meeting_caption,';
  v_message_marker text := '''birthday_message'', u.birthday_message,';
  v_replacement text := v_anchor || E'\n    ''birthday_message'', u.birthday_message,\n    ''birthday_letter'', u.birthday_letter,';
  v_signatures text[] := ARRAY[
    'public.get_unlisted_universe_by_slug(text)',
    'public.get_universe_by_slug(text,text)'
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_signatures LOOP
    v_definition := pg_catalog.pg_get_functiondef(v_signature::regprocedure);

    IF pg_catalog.strpos(v_definition, v_message_marker) > 0 THEN
      RAISE NOTICE '% already returns birthday copy.', v_signature;
    ELSE
      IF (pg_catalog.length(v_definition) - pg_catalog.length(pg_catalog.replace(v_definition, v_anchor, ''))) / pg_catalog.length(v_anchor) <> 1 THEN
        RAISE EXCEPTION 'Could not find exactly one meeting_caption JSON field in %; no read function change was applied.', v_signature;
      END IF;
      v_definition := pg_catalog.replace(v_definition, v_anchor, v_replacement);
      EXECUTE v_definition;
    END IF;
  END LOOP;
END;
$migration$;

COMMIT;
'@

# Keep the standalone SQL and the local migration byte-for-byte identical.
$files['supabase/migrations/0014_birthday_content_and_save.sql'] = $migration

# Back up all existing files before writing any changes.
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupRoot = Join-Path $projectRoot "backups\birthday-personalization-v3-$stamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
$backupFiles = @($required | Where-Object { $_ -ne 'supabase/migrations/0013_birthday_page_experience.sql' })
foreach ($file in $backupFiles) {
  $source = Get-ProjectPath $file
  $destination = Join-Path $backupRoot ($file -replace '/', '__')
  Copy-Item -LiteralPath $source -Destination $destination -Force
}

foreach ($file in $files.Keys) {
  $destination = Get-ProjectPath $file
  $parent = Split-Path -Parent $destination
  if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
  [System.IO.File]::WriteAllText($destination, [string]$files[$file], $utf8NoBom)
}

Write-Host "`nDogum gunu kisisellestirme V3 dosyalara uygulandi." -ForegroundColor Green
Write-Host "Yedek klasoru: $backupRoot" -ForegroundColor DarkGray
Write-Host "Yeni migration: supabase/migrations/0014_birthday_content_and_save.sql" -ForegroundColor Yellow
Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'Typecheck basarisiz. Yedekler backups\birthday-personalization-v3-* altinda duruyor.' }
Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build basarisiz. Yedekler backups\birthday-personalization-v3-* altinda duruyor.' }
Write-Host "`nBasarili. Sonraki adim Supabase SQL Editor'de 0014 migration dosyasini calistirmak." -ForegroundColor Green
Write-Host "Degisiklikler commit edilmedi veya uzak depoya gonderilmedi." -ForegroundColor DarkGray
