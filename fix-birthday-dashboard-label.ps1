$ErrorActionPreference = 'Stop'

$projectRoot = (Get-Location).Path
$packagePath = Join-Path $projectRoot 'package.json'
$filePath = Join-Path $projectRoot 'src\app\dashboard\page.tsx'

if (-not (Test-Path -LiteralPath $packagePath) -or -not (Test-Path -LiteralPath $filePath)) {
    throw 'Proje klasorunde degilsiniz. Once: cd "$HOME\Desktop\project_universe_v3" komutunu calistirin.'
}

$content = [System.IO.File]::ReadAllText($filePath)
$old = "  'memory-journal': 'Memory Journal',"
$new = $old + [Environment]::NewLine + "  'birthday-page': 'Doğum Günü',"

if ($content.Contains("'birthday-page':")) {
    Write-Host 'Dogum Gunu etiketi zaten mevcut; dosya degistirilmedi.' -ForegroundColor Yellow
}
elseif ($content.Contains($old)) {
    $backupDir = Join-Path $projectRoot 'backups\birthday-dashboard-fix'
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    Copy-Item -LiteralPath $filePath -Destination (Join-Path $backupDir "page.tsx.$stamp.bak") -Force

    $updated = $content.Replace($old, $new)
    $encoding = New-Object System.Text.UTF8Encoding($true)
    [System.IO.File]::WriteAllText($filePath, $updated, $encoding)
    Write-Host 'Dashboard deneyim listesine Dogum Gunu eklendi.' -ForegroundColor Green
    Write-Host "Yedek: $backupDir"
}
else {
    throw "Beklenen deneyim etiketi bulunamadi: $old Dosya degistirilmedi."
}

$verified = [System.IO.File]::ReadAllText($filePath)
if (-not $verified.Contains("'birthday-page': 'Doğum Günü'")) {
    throw 'Degisiklik dogrulanamadi; kontroller calistirilmadi.'
}

Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript kontrolu basarisiz oldu.' }

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Production build basarisiz oldu.' }

Write-Host "`nTamamlandi: Dogum Gunu dashboard etiketi eklendi; typecheck ve build basarili." -ForegroundColor Green
