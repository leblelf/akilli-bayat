param(
    [Parameter(Mandatory = $true)] [string] $PublishDirectory,
    [Parameter(Mandatory = $true)] [string] $BackendDirectory,
    [Parameter(Mandatory = $true)] [string] $InstallDirectory,
    [string] $Version = "2.4.0",
    [string] $ResultPath = (Join-Path $PSScriptRoot 'update-result.json')
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $PublishDirectory)) { throw "Yayın klasörü bulunamadı: $PublishDirectory" }
if (-not (Test-Path -LiteralPath $BackendDirectory)) { throw "Backend klasörü bulunamadı: $BackendDirectory" }
if (-not (Test-Path -LiteralPath $InstallDirectory)) { throw "Kurulum klasörü bulunamadı: $InstallDirectory" }

$resolvedInstall = (Resolve-Path -LiteralPath $InstallDirectory).Path
$installedExe = Join-Path $resolvedInstall 'AkilliBayatAdmin.exe'
if (-not (Test-Path -LiteralPath $installedExe)) { throw 'Installed executable not found.' }
$backupDirectory = Join-Path $env:LOCALAPPDATA ('AkilliBayat\update-backups\' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$null = New-Item -ItemType Directory -Path $backupDirectory -Force
try {
    # Stop only this application's windows, then its local API listener.
    $apps = @(Get-Process -Name 'AkilliBayatAdmin' -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -eq $installedExe })
    foreach ($applicationProcess in $apps) { $null = $applicationProcess.CloseMainWindow() }
    foreach ($applicationProcess in $apps) {
        if (-not $applicationProcess.WaitForExit(10000)) { throw 'Close Akilli Bayat before updating.' }
    }
    $listener = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($listener) {
        $apiProcess = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $listener.OwningProcess)
        if ($apiProcess.Name -ne 'node.exe' -or $apiProcess.CommandLine -notmatch 'src[/\\]server\.js') {
            throw 'Port 4000 belongs to an unknown process; update stopped.'
        }
        Stop-Process -Id $apiProcess.ProcessId -ErrorAction Stop
        Wait-Process -Id $apiProcess.ProcessId -Timeout 10 -ErrorAction SilentlyContinue
    }
    Copy-Item -LiteralPath $installedExe -Destination $backupDirectory -Force
    Copy-Item -LiteralPath (Join-Path $resolvedInstall 'backend\src') -Destination (Join-Path $backupDirectory 'src') -Recurse -Force
    foreach ($publishedFile in (Get-ChildItem -LiteralPath $PublishDirectory -Force)) {
        for ($attempt = 0; $attempt -lt 12; $attempt++) {
            try {
                Copy-Item -LiteralPath $publishedFile.FullName -Destination $resolvedInstall -Recurse -Force -ErrorAction Stop
                break
            } catch {
                if ($attempt -ge 11) { throw }
                Start-Sleep -Seconds 1
            }
        }
    }
    Get-ChildItem -LiteralPath (Join-Path $BackendDirectory 'src') -Force | Copy-Item -Destination (Join-Path $resolvedInstall 'backend\src') -Recurse -Force
    foreach ($file in @('package.json', 'package-lock.json')) {
        Copy-Item -LiteralPath (Join-Path $BackendDirectory $file) -Destination (Join-Path $resolvedInstall ('backend\' + $file)) -Force
    }
    # Paket kilidiyle uyumlu API bağımlılıklarını da güncelle; kullanıcı verilerine dokunma.
    & robocopy (Join-Path $BackendDirectory 'node_modules') (Join-Path $resolvedInstall 'backend\node_modules') /E /XD .cache /R:1 /W:1 /NFL /NDL /NJH /NJS
    if ($LASTEXITCODE -ge 8) { throw 'API dependencies could not be copied.' }
    $uninstallKey = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{E19B3770-29C8-47F6-A4F8-2763517B6C7D}_is1'
    if (Test-Path -LiteralPath $uninstallKey) { Set-ItemProperty -LiteralPath $uninstallKey -Name DisplayVersion -Value $Version }
    @{ success = $true; version = $Version; backup = $backupDirectory } |
        ConvertTo-Json | Set-Content -LiteralPath $ResultPath -Encoding UTF8
} catch {
    @{ success = $false; message = $_.Exception.Message; backup = $backupDirectory } |
        ConvertTo-Json | Set-Content -LiteralPath $ResultPath -Encoding UTF8
    exit 1
}
