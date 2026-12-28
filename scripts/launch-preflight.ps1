$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
if (-not (Test-Path -LiteralPath (Join-Path $root 'package.json')) -or -not (Test-Path -LiteralPath (Join-Path $root 'supabase\migrations\0016_allow_cosmic_feature_edits_on_published.sql'))) {
  throw 'Proje kok dizini veya 0018 migration bulunamadi.'
}

Write-Host 'Project Universe Launch V1 on kontrolu' -ForegroundColor Cyan
$envPath = Join-Path $root '.env.local'
if (-not (Test-Path -LiteralPath $envPath)) {
  Write-Warning '.env.local bulunamadi. Build kontrolu devam edecek; canli Supabase testi yapilamaz.'
} else {
  $envText = [System.IO.File]::ReadAllText($envPath)
  $required = @('NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','NEXT_PUBLIC_SITE_URL','SUPABASE_SERVICE_ROLE_KEY')
  $missing = @()
  foreach ($name in $required) {
    $pattern = '(?m)^\s*' + [regex]::Escape($name) + '\s*=\s*(?!$|YOUR_|https://YOUR_PROJECT)(.+?)\s*$'
    if (-not [regex]::IsMatch($envText, $pattern)) { $missing += $name }
  }
  if ($missing.Count -gt 0) {
    Write-Warning ('Eksik veya ornek degerde environment degiskenleri: ' + ($missing -join ', '))
  } else {
    Write-Host 'Gerekli environment degisken adlari mevcut (degerler ekrana yazdirilmadi).' -ForegroundColor Green
  }
}

Write-Host 'Release dosya kontrolu...' -ForegroundColor Cyan
& npm.cmd run release-check
if ($LASTEXITCODE -ne 0) { throw 'Release dosya kontrolu basarisiz.' }

Write-Host 'TypeScript kontrolu...' -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript kontrolu basarisiz.' }

Write-Host 'Production build...' -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Production build basarisiz.' }

Write-Host 'Launch V1 on kontrolleri basarili.' -ForegroundColor Green
Write-Host 'Canli yayina almadan once DEPLOYMENT.md smoke test listesini tamamlayin.' -ForegroundColor Yellow
