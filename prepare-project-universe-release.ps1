$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path

if (-not (Test-Path -LiteralPath (Join-Path $root 'package.json')) -or -not (Test-Path -LiteralPath (Join-Path $root 'src\app'))) {
    throw 'Bu klasor Project Universe proje kok dizini gibi gorunmuyor. package.json ve src\app bulunamadi.'
}

$downloads = Join-Path $HOME 'Downloads'
if (-not (Test-Path -LiteralPath $downloads)) {
    New-Item -ItemType Directory -Path $downloads -Force | Out-Null
}
$zipPath = Join-Path $downloads 'project-universe-release-source.zip'
if (Test-Path -LiteralPath $zipPath) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $zipPath = Join-Path $downloads "project-universe-release-source-$stamp.zip"
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$excludedDirectories = @('.git','node_modules','.next','backups','.turbo','coverage','dist','build','out','.vercel','.cache','playwright-report','test-results')
$excludedExtensions = @('.pem','.key','.p12','.pfx','.log','.bak','.tmp')
$files = Get-ChildItem -LiteralPath $root -Recurse -File -Force | Where-Object {
    $file = $_
    $relative = $file.FullName.Substring($root.Length).TrimStart('\','/')
    $parts = $relative -split '[\\/]'
    $hasExcludedDirectory = $false
    foreach ($part in $parts) {
        if ($excludedDirectories -contains $part) { $hasExcludedDirectory = $true; break }
    }
    if ($hasExcludedDirectory) { return $false }

    $name = $file.Name
    if ($name -eq '.env' -or ($name.StartsWith('.env.') -and $name -ne '.env.example')) { return $false }
    if ($name -eq '.npmrc' -or $name -eq '.git-credentials') { return $false }
    if ($excludedExtensions -contains $file.Extension.ToLowerInvariant()) { return $false }
    if ($name -match '(^|\.)anasayfa\.patch$|\.patch$') { return $false }
    if ($name -match '^(service-account|credentials|secrets?)(\.|-)') { return $false }
    if (($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { return $false }
    return $true
}

if (-not $files -or $files.Count -eq 0) { throw 'Projede paketlenecek dosya bulunamadi.' }

$archive = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($root.Length).TrimStart('\','/').Replace('\','/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $archive,
            $file.FullName,
            $relative,
            [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
}
finally {
    $archive.Dispose()
}

$branch = (& git branch --show-current 2>$null | Out-String).Trim()
Write-Host ''
Write-Host 'Project Universe kaynak paketi hazir.' -ForegroundColor Green
Write-Host ("Dal: {0}" -f $(if ($branch) { $branch } else { 'Git bilgisi alinamadi' }))
Write-Host ("Dosya sayisi: {0}" -f $files.Count)
Write-Host ("Paket: {0}" -f $zipPath) -ForegroundColor Cyan
Write-Host ''
Write-Host 'Guvenlik: .env.local ve diger .env dosyalari, node_modules, .next, .git ve backups pakete eklenmedi.' -ForegroundColor Yellow
Write-Host 'Bu ZIP yalnizca kaynak incelemesi icindir; yerel ayarlarin ve veritabanin degistirilmedi.'
