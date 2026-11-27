param(
    [Parameter(Mandatory=$true)][string]$PackageDirectory,
    [Parameter(Mandatory=$true)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [switch]$Apply
)

# Local, desktop-only update. Never touches API, MongoDB, client settings or sessions.
$ErrorActionPreference = 'Stop'
$taskInstall = Join-Path 'C:\Program Files' ('Akilli Bayat Y' + [char]0x00F6 + 'netim')
$taskPackage = (Resolve-Path -LiteralPath $PackageDirectory).Path.TrimEnd('\')
$taskAllowedRoot = 'C:\Users\ghost\AppData\Local\AkilliBayat\updates'
if ([IO.Path]::GetDirectoryName($taskPackage) -ne $taskAllowedRoot -or [IO.Path]::GetFileName($taskPackage) -notmatch ('^'+[regex]::Escape($Version)+'-\d{8}$')) { throw 'Unexpected local update package.' }
$taskSource = Join-Path $taskPackage 'desktop'
$taskBackup = Join-Path $taskPackage 'installed-backup'
$taskResult = Join-Path $taskPackage 'install-result.json'
$taskExe = Join-Path $taskInstall 'AkilliBayatAdmin.exe'
$taskRegistry = 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{E19B3770-29C8-47F6-A4F8-2763517B6C7D}_is1'
$taskApplied = @()
$taskCopyStarted = $false
$taskOldVersion = $null

function Assert-ChildPath([string]$Path, [string]$Parent) {
    $taskFull = [IO.Path]::GetFullPath($Path)
    if (-not $taskFull.StartsWith($Parent+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Path escaped its approved directory.' }
    return $taskFull
}

try {
    if ((Resolve-Path -LiteralPath $taskInstall).Path -ne $taskInstall) { throw 'Unexpected installation location.' }
    if ((Get-Item -LiteralPath $taskInstall).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse installation target is not supported.' }
    if ((Get-Item -LiteralPath $taskPackage).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse package directory is not supported.' }
    if ((Get-Item -LiteralPath $taskSource).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse publish directory is not supported.' }
    if ((Get-Item -LiteralPath (Join-Path $taskSource 'AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne ($Version+'.0')) { throw 'Unexpected package version.' }
    if (-not (Test-Path -LiteralPath $taskExe)) { throw 'Installed application not found.' }
    $taskEntries = @(Get-ChildItem -LiteralPath $taskSource -Force -Recurse)
    if ($taskEntries | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }) { throw 'Reparse publish paths are not supported.' }
    $taskFiles = @($taskEntries | Where-Object { -not $_.PSIsContainer -and $_.Extension -ne '.xml' })
    if ($taskFiles.Count -eq 0) { throw 'Empty publish directory.' }
    $taskManifest = @()
    foreach ($taskFile in $taskFiles) {
        if ($taskFile.Extension -notin @('.exe','.dll','.json','.jpg','.png','.ico','.pdb')) { throw 'Unexpected publish file type.' }
        $taskRelative = $taskFile.FullName.Substring($taskSource.Length).TrimStart('\')
        if ($taskRelative -match '(^|\\)(backend|sessions|client-settings\.json)(\\|$)') { throw 'User or server configuration cannot be deployed by this updater.' }
        $taskTarget = Assert-ChildPath (Join-Path $taskInstall $taskRelative) $taskInstall
        $taskParent = [IO.Path]::GetDirectoryName($taskTarget)
        while ($taskParent -ne $taskInstall) {
            if ((Test-Path -LiteralPath $taskParent) -and ((Get-Item -LiteralPath $taskParent).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Reparse destination parent is not supported.' }
            $taskParent = [IO.Path]::GetDirectoryName($taskParent)
        }
        if ((Test-Path -LiteralPath $taskTarget) -and ((Get-Item -LiteralPath $taskTarget).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Reparse destination is not supported.' }
        $taskManifest += [PSCustomObject]@{relative=$taskRelative;source=$taskFile.FullName;target=$taskTarget;sha256=(Get-FileHash -LiteralPath $taskFile.FullName -Algorithm SHA256).Hash;existed=(Test-Path -LiteralPath $taskTarget)}
    }
    if (-not $Apply) {
        [PSCustomObject]@{preview=$true;version=$Version;fileCount=$taskManifest.Count;destination=$taskInstall;backup=$taskBackup}
        exit 0
    }
    if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Administrator approval is required for the existing Program Files installation.' }
    if (Get-Process -Name AkilliBayatAdmin -ErrorAction SilentlyContinue) { throw 'Close Akilli Bayat before updating; no process will be force-stopped.' }
    if (Test-Path -LiteralPath $taskBackup) { throw 'Backup already exists; refusing to overwrite recovery data.' }
    New-Item -ItemType Directory -Path $taskBackup | Out-Null
    foreach ($taskFile in $taskManifest | Where-Object existed) {
        $taskBackupFile = Assert-ChildPath (Join-Path $taskBackup $taskFile.relative) $taskBackup
        New-Item -ItemType Directory -Path ([IO.Path]::GetDirectoryName($taskBackupFile)) -Force | Out-Null
        Copy-Item -LiteralPath $taskFile.target -Destination $taskBackupFile
        if ((Get-FileHash -LiteralPath $taskFile.target).Hash -ne (Get-FileHash -LiteralPath $taskBackupFile).Hash) { throw 'Backup verification failed before deployment.' }
    }
    $taskManifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $taskPackage 'desktop-manifest.json') -Encoding UTF8
    if (Test-Path -LiteralPath $taskRegistry) { $taskOldVersion = (Get-ItemProperty -LiteralPath $taskRegistry).DisplayVersion }
    $taskCopyStarted = $true
    foreach ($taskFile in $taskManifest) {
        if ((Get-FileHash -LiteralPath $taskFile.source).Hash -ne $taskFile.sha256) { throw 'Publish file changed after validation.' }
        New-Item -ItemType Directory -Path ([IO.Path]::GetDirectoryName($taskFile.target)) -Force | Out-Null
        $taskApplied += $taskFile
        Copy-Item -LiteralPath $taskFile.source -Destination $taskFile.target -Force
        if ((Get-FileHash -LiteralPath $taskFile.target).Hash -ne $taskFile.sha256) { throw 'Installed file verification failed.' }
    }
    if (Test-Path -LiteralPath $taskRegistry) { Set-ItemProperty -LiteralPath $taskRegistry -Name DisplayVersion -Value $Version }
    @{success=$true;version=$Version;files=$taskManifest.Count;backup=$taskBackup;desktopOnly=$true} | ConvertTo-Json | Set-Content -LiteralPath $taskResult -Encoding UTF8
} catch {
    $taskFailure = $_.Exception.Message
    $taskRollback = @()
    if ($taskCopyStarted) {
        foreach ($taskFile in $taskApplied) {
            try {
                if ($taskFile.existed) {
                    Copy-Item -LiteralPath (Join-Path $taskBackup $taskFile.relative) -Destination $taskFile.target -Force
                } else {
                    # Only remove the exact new file created by this failed update.
                    $taskNewTarget = Assert-ChildPath $taskFile.target $taskInstall
                    if (Test-Path -LiteralPath $taskNewTarget) { Remove-Item -LiteralPath $taskNewTarget -Force }
                }
            } catch { $taskRollback += $_.Exception.Message }
        }
        if ($taskOldVersion) { try { Set-ItemProperty -LiteralPath $taskRegistry -Name DisplayVersion -Value $taskOldVersion } catch { $taskRollback += $_.Exception.Message } }
    }
    @{success=$false;message=$taskFailure;backup=$taskBackup;rollbackErrors=$taskRollback} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $taskResult -Encoding UTF8
    Write-Error $taskFailure
    exit 1
}
