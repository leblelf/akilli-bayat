param(
  [Parameter(Mandatory=$true)][string]$PublishDirectory,
  [Parameter(Mandatory=$true)][string]$InstallDirectory,
  [Parameter(Mandatory=$true)][string]$BackupDirectory,
  [Parameter(Mandatory=$true)][string]$ResultPath,
  [switch]$ResumeCopy
)
$ErrorActionPreference='Stop'
try {
  $taskInstall=(Resolve-Path -LiteralPath $InstallDirectory).Path.TrimEnd('\')
  $taskPublish=(Resolve-Path -LiteralPath $PublishDirectory).Path.TrimEnd('\')
  if($taskInstall -ne 'C:\Program Files\Akilli Bayat Yönetim'){throw 'Unexpected installation target.'}
  if($taskPublish -notlike 'C:\Users\ghost\AppData\Local\AkilliBayat\updates\*\desktop'){throw 'Unexpected publish source.'}
  if($BackupDirectory -notlike 'C:\Users\ghost\AppData\Local\AkilliBayat\updates\*\installed-backup'){throw 'Unexpected backup target.'}
  $taskExe=Join-Path $taskPublish 'AkilliBayatAdmin.exe'
  if((Get-Item -LiteralPath $taskExe).VersionInfo.FileVersion -ne '2.5.0.0'){throw 'Unexpected update version.'}
  if(Get-Process AkilliBayatAdmin -ErrorAction SilentlyContinue){throw 'Application must be closed first.'}
  if($ResumeCopy){
    $taskOld=Join-Path $BackupDirectory 'AkilliBayatAdmin.exe'
    if(-not (Test-Path -LiteralPath $taskOld) -or (Get-Item -LiteralPath $taskOld).VersionInfo.FileVersion -ne '2.4.0.0'){throw 'Original verified backup required.'}
  }else{
    if(Test-Path -LiteralPath $BackupDirectory){throw 'Backup target already exists.'}
    New-Item -ItemType Directory -Path $BackupDirectory | Out-Null
    Get-ChildItem -LiteralPath $taskInstall -Force | ForEach-Object {Copy-Item -LiteralPath $_.FullName -Destination $BackupDirectory -Recurse -Force}
    $taskOld=Join-Path $BackupDirectory 'AkilliBayatAdmin.exe'
    if((Get-FileHash -LiteralPath $taskOld).Hash -ne (Get-FileHash -LiteralPath (Join-Path $taskInstall 'AkilliBayatAdmin.exe')).Hash){throw 'Backup integrity failed.'}
  }
  foreach($taskFile in Get-ChildItem -LiteralPath $taskPublish -File -Recurse | Where-Object {$_.Extension -ne '.xml'}){
    if($taskFile.Extension -notin @('.exe','.dll','.json','.jpg','.png','.ico','.pdb')){throw 'Unexpected publish file type.'}
    $taskRelative=$taskFile.FullName.Substring($taskPublish.Length).TrimStart('\')
    $taskDestination=[IO.Path]::GetFullPath((Join-Path $taskInstall $taskRelative))
    if(-not $taskDestination.StartsWith($taskInstall+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Target outside installation.'}
    New-Item -ItemType Directory -Path ([IO.Path]::GetDirectoryName($taskDestination)) -Force | Out-Null
    Copy-Item -LiteralPath $taskFile.FullName -Destination $taskDestination -Force
    if((Get-FileHash -LiteralPath $taskFile.FullName).Hash -ne (Get-FileHash -LiteralPath $taskDestination).Hash){throw 'Updated file integrity failed.'}
  }
  # Retire the old bundled server only after a complete verified backup. No database/user files are deleted.
  $taskOldBackend=Join-Path $taskInstall 'backend'
  if(Test-Path -LiteralPath $taskOldBackend){
    $taskResolvedBackend=(Resolve-Path -LiteralPath $taskOldBackend).Path
    $taskRetired=Join-Path $BackupDirectory 'retired-installed-backend'
    if($taskResolvedBackend -ne 'C:\Program Files\Akilli Bayat Yönetim\backend' -or (Test-Path -LiteralPath $taskRetired)){throw 'Invalid server retirement targets.'}
    Move-Item -LiteralPath $taskResolvedBackend -Destination $taskRetired
  }
  $taskRegistry='HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{E19B3770-29C8-47F6-A4F8-2763517B6C7D}_is1'
  if(Test-Path -LiteralPath $taskRegistry){Set-ItemProperty -LiteralPath $taskRegistry -Name DisplayVersion -Value '2.5.0'}
  @{success=$true;version='2.5.0';backup=$BackupDirectory}|ConvertTo-Json|Set-Content -LiteralPath $ResultPath -Encoding UTF8
}catch{
  @{success=$false;message=$_.Exception.Message;backup=$BackupDirectory}|ConvertTo-Json|Set-Content -LiteralPath $ResultPath -Encoding UTF8
  exit 1
}
