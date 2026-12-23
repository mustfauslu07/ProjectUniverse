$ErrorActionPreference = 'Stop'

$projectRoot = (Get-Location).Path
$tsconfigPath = Join-Path $projectRoot 'tsconfig.json'
if (-not (Test-Path -LiteralPath $tsconfigPath)) {
    throw "tsconfig.json bulunamadi. Once proje klasorune gecin: $projectRoot"
}

$raw = [System.IO.File]::ReadAllText($tsconfigPath)
try {
    $config = $raw | ConvertFrom-Json
} catch {
    throw "tsconfig.json okunamadi; dosyaya dokunulmadi. Ayrinti: $($_.Exception.Message)"
}

if ($null -eq $config.compilerOptions) {
    throw 'tsconfig.json icinde compilerOptions bulunamadi; dosyaya dokunulmadi.'
}

$excludeValues = @()
if ($null -ne $config.exclude) {
    $excludeValues = @($config.exclude | ForEach-Object { [string]$_ })
}

if ($excludeValues -notcontains 'backups') {
    $backupRoot = Join-Path $projectRoot 'backups'
    if (Test-Path -LiteralPath $backupRoot) {
        $config.exclude = @($excludeValues + 'backups')

        $backupFolder = Join-Path $backupRoot ('tsconfig-fix-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
        New-Item -ItemType Directory -Path $backupFolder -Force | Out-Null
        Copy-Item -LiteralPath $tsconfigPath -Destination (Join-Path $backupFolder 'tsconfig.json.before') -Force

        $json = $config | ConvertTo-Json -Depth 100
        $encoding = New-Object System.Text.UTF8Encoding($false)
        [System.IO.File]::WriteAllText($tsconfigPath, $json + [Environment]::NewLine, $encoding)
        Write-Host "tsconfig.json guncellendi. 'backups' TypeScript kapsamindan cikarildi." -ForegroundColor Green
        Write-Host "tsconfig yedegi: $backupFolder"
    } else {
        Write-Host "backups klasoru bulunamadi; tsconfig degistirilmedi." -ForegroundColor Yellow
    }
} else {
    Write-Host "'backups' zaten TypeScript kapsamindan cikarilmis."
}

Write-Host "`nTypeScript kontrolu basliyor..." -ForegroundColor Cyan
& npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) {
    throw 'TypeScript kontrolu basarisiz. Uygulama dosyalari degistirilmedi; yalnizca tsconfig exclude ayari kontrol edildi.'
}

Write-Host "`nProduction build basliyor..." -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) {
    throw 'Production build basarisiz. Ciktiyi paylasin; yedekleri silmeyin.'
}

Write-Host "`nTamamlandi: yedek dosyalari derleme disinda; typecheck ve build basarili." -ForegroundColor Green
