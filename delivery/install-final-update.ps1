$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$installed='C:\Users\ghost\AppData\Local\Programs\AkilliBayatDemo'
$package='C:\Users\ghost\Desktop\Akilli_Bayat_Sunum'
$shared=Join-Path $package '06_Ortak_Mobil/02_Bilgisayar'
$built=Join-Path $repo 'artifacts/final-package-2.10.0/demo-app'
$setup=Join-Path $repo 'artifacts/final-package-2.10.0/installer/AkilliBayatDemoSetup-2.10.0.exe'
$apk=Join-Path $repo 'artifacts/mobile-prototype/Akilli-Bayat-Vatandas-Demo-1.5.0.apk'
$addition=Join-Path $package '10_Sunum_Teslim_2.10.0'
if(Test-Path -LiteralPath $addition){throw 'Existing delivery is preserved. Review it before repeating this update.'}
foreach($file in @($setup,$apk,(Join-Path $built 'desktop/AkilliBayatAdmin.exe'))){if(!(Test-Path -LiteralPath $file)){throw "Artifact missing: $file"}}
if((Get-Item -LiteralPath (Join-Path $built 'desktop/AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne '2.10.0.0'){throw 'Wrong desktop version.'}
if((Get-Item -LiteralPath $setup).Length -lt 50000000){throw 'Incomplete installer.'}
if((Get-Content -LiteralPath (Join-Path $repo 'artifacts/final-full-backend-test.log') -Raw) -notmatch 'pass 165'){throw 'Full backend test completion required.'}
if((Get-Content -LiteralPath (Join-Path $repo 'artifacts/final-full-backend-test.log') -Raw) -notmatch 'fail 0'){throw 'Backend failures must be resolved.'}
if((Get-Content -LiteralPath (Join-Path $repo 'artifacts/final-android-build.log') -Raw) -notmatch 'BUILD SUCCESSFUL'){throw 'Android build evidence required.'}
foreach($relative in @('artifacts/mobile-connected/verification/results.json','artifacts/mobile-prototype/verification/results.json','artifacts/final-packaged-demo-test.json')){
 if(!(Get-Content -LiteralPath (Join-Path $repo $relative) -Raw|ConvertFrom-Json).passed){throw "Verification failed: $relative"}
}
$audit=Get-Content -LiteralPath (Join-Path $repo 'artifacts/mobile-connected/verification/accessibility.json') -Raw|ConvertFrom-Json
if(@($audit.reports|Where-Object {$_.violations.Count -gt 0}).Count -gt 0){throw 'Accessibility violations require review.'}
if(@($audit.reports).Count -lt 62){throw 'Full accessibility evidence required.'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$apkArchive=[IO.Compression.ZipFile]::OpenRead($apk)
try {
 foreach($asset in @('platform-i18n.js','platform.js','platform-account.js','platform-map.js','platform.css','premium.js','citizen-experience.js')){
  $expected=(Get-FileHash -LiteralPath (Join-Path $repo ('mobile_app/'+$asset))).Hash
  if((Get-FileHash -LiteralPath (Join-Path $built ('mobile/web/'+$asset))).Hash -ne $expected){throw "Stale packaged mobile asset: $asset"}
  $entry=$apkArchive.GetEntry('assets/'+$asset)
  if(!$entry){throw "APK asset missing: $asset"}
  $stream=$entry.Open();$sha=[Security.Cryptography.SHA256]::Create()
  try {$actual=[BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','')} finally {$stream.Dispose();$sha.Dispose()}
  if($actual -ne $expected){throw "Stale APK asset: $asset"}
 }
} finally {$apkArchive.Dispose()}
# Ensure the package is the tested source revision, not a stale stage.
foreach($file in Get-ChildItem -LiteralPath (Join-Path $repo 'backend/src') -Recurse -File){
 $relative=$file.FullName.Substring((Join-Path $repo 'backend/src').Length+1)
 if((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath (Join-Path $built ('backend/src/'+$relative))).Hash){throw "Stale backend file: $relative"}
}
$owner=Get-Content -LiteralPath (Join-Path $installed 'demo/.runtime/demo-owner.json') -Raw|ConvertFrom-Json
if($owner.application -ne 'akilli-bayat-demo-v270'){throw 'Installation ownership could not be verified.'}
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
if(Get-Process AkilliBayatAdmin,BayatMobilSunum -ErrorAction SilentlyContinue){throw 'Close the application after saving before this update. No process was stopped.'}
if(Get-NetTCPConnection -State Listen -LocalPort 4100,47117,4188 -ErrorAction SilentlyContinue){throw 'Demo/shared host is still running; consistent backup required.'}
$backup=Join-Path 'C:\Users\ghost\AppData\Local\AkilliBayat\Backups' ('final-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup|Out-Null
& icacls.exe $backup '/inheritance:r' '/grant:r' "$env:USERDOMAIN\$($env:USERNAME):(OI)(CI)F" '*S-1-5-18:(OI)(CI)F'|Out-Null
if($LASTEXITCODE -ne 0){throw 'Private backup protection failed.'}
foreach($section in @('demo','desktop','backend','mobile')){Copy-Item -LiteralPath (Join-Path $installed $section) -Destination (Join-Path $backup $section) -Recurse}
Copy-Item -LiteralPath $shared -Destination (Join-Path $backup 'shared-mobile') -Recurse
Copy-Item -LiteralPath (Join-Path $package 'DOSYA_DOGRULAMA.json'),(Join-Path $package 'ONCE_BUNU_OKUYUN.txt') -Destination $backup
$privateRoot=Join-Path $installed 'demo/.runtime'
$privateHashes=@{}
Get-ChildItem -LiteralPath $privateRoot -File -Recurse|ForEach-Object{$privateHashes[$_.FullName]=(Get-FileHash -LiteralPath $_.FullName).Hash}
# Add/replace application files only. Never delete directories or touch .runtime.
foreach($section in @('desktop','backend','demo','mobile','licenses')){
 $source=Join-Path $built $section
 foreach($file in Get-ChildItem -LiteralPath $source -Recurse -File){
  $relative=$file.FullName.Substring($source.Length+1)
  if($relative -match '(^|[\\/])\.runtime([\\/]|$)' -or $file.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Unsafe build entry.'}
  $target=[IO.Path]::GetFullPath((Join-Path $installed ($section+'/'+$relative)))
  if(!$target.StartsWith($installed+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Update target escaped installation.'}
  New-Item -ItemType Directory -Path (Split-Path $target) -Force|Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $target -Force
 }
}
foreach($path in $privateHashes.Keys){if((Get-FileHash -LiteralPath $path).Hash -ne $privateHashes[$path]){throw 'Private runtime changed unexpectedly.'}}
foreach($file in Get-ChildItem -LiteralPath (Join-Path $built 'mobile') -Recurse -File){
 $target=Join-Path $shared $file.FullName.Substring((Join-Path $built 'mobile').Length+1)
 New-Item -ItemType Directory -Path (Split-Path $target) -Force|Out-Null
 Copy-Item -LiteralPath $file.FullName -Destination $target -Force
}
foreach($dir in @('01_Kurulum','02_Kilavuz','03_Test_Kanitlari','04_Kaynak','05_Lisanslar')){New-Item -ItemType Directory -Path (Join-Path $addition $dir) -Force|Out-Null}
Copy-Item -LiteralPath $setup,$apk -Destination (Join-Path $addition '01_Kurulum')
Copy-Item -LiteralPath (Join-Path $repo 'docs/TESLIM_2.10.0.txt') -Destination (Join-Path $addition '02_Kilavuz')
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts') -File | Where-Object Name -match '^final-.*\.(log|json)$' | Copy-Item -Destination (Join-Path $addition '03_Test_Kanitlari')
foreach($kind in @('connected','prototype')){Copy-Item -LiteralPath (Join-Path $repo "artifacts/mobile-$kind/verification/results.json") -Destination (Join-Path $addition "03_Test_Kanitlari/mobile-$kind-results.json")}
Copy-Item -LiteralPath (Join-Path $repo 'artifacts/mobile-connected/verification/platform-profile.png'),(Join-Path $repo 'artifacts/mobile-connected/verification/accessibility.json'),(Join-Path $repo 'artifacts/mobile-connected/verification/final-mobile-dark.png') -Destination (Join-Path $addition '03_Test_Kanitlari')
Get-ChildItem -LiteralPath (Join-Path $built 'licenses') | Copy-Item -Destination (Join-Path $addition '05_Lisanslar') -Recurse
Copy-Item -LiteralPath (Join-Path $repo 'mobile_app/VENDOR-NOTICES.md'),(Join-Path $repo 'mobile_app/LEAFLET-LICENSE.txt') -Destination (Join-Path $addition '05_Lisanslar')
. (Join-Path $PSScriptRoot 'Common.ps1')
Assert-DeliverySourceSafety
Assert-DeliverySourceCompleteness
$sources=Get-DeliverySourceFiles
$sources+=Get-ChildItem -LiteralPath (Join-Path $repo 'mobile_android'),(Join-Path $repo 'mobile_presentation_launcher') -Recurse -File | Where-Object {$_.FullName -notmatch '\\(build|bin|obj|\.gradle|\.idea|src\\main\\assets)\\' -and $_.Name -notmatch 'local\.properties|keystore|signing' -and $_.Extension -in @('.java','.kt','.gradle','.properties','.xml','.ps1','.mjs','.cs','.csproj','.md','.json','.bat')}
$sourceStage=Join-Path $repo ('artifacts/final-source-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $sourceStage|Out-Null
foreach($file in $sources|Sort-Object FullName -Unique){$target=Join-Path $sourceStage $file.FullName.Substring($repo.Length+1);New-Item -ItemType Directory -Path (Split-Path $target) -Force|Out-Null;Copy-Item -LiteralPath $file.FullName -Destination $target}
Compress-Archive -Path (Join-Path $sourceStage '*') -DestinationPath (Join-Path $addition '04_Kaynak/Akilli_Bayat_Kaynak_2.10.0.zip')
$readmePath=Join-Path $package 'ONCE_BUNU_OKUYUN.txt'
$previous=Get-Content -LiteralPath $readmePath -Raw
$intro="GÜNCEL SÜRÜM: Windows/API 2.10.0 / Android 1.5.0-demo`r`nGüncel kurulum, APK ve kapsam: 10_Sunum_Teslim_2.10.0`r`nKurulu uygulama ve 06_Ortak_Mobil aynı verilerle çalışır. Önceki kurulumlar geçmiş sürümlerdir.`r`nYeni: hesap güvenlik uyarıları, erişilebilirlik düzeltmeleri, genişletilmiş dil desteği, mahalle/hizmet harita filtreleri.`r`nKurumsal HTTPS sunucu yoktur; bu paket sunum içindir, üretim onayı değildir. Açık geliştirme/entegrasyon işleri kılavuzdadır.`r`n`r`n--- ÖNCEKİ NOTLAR ---`r`n"
[IO.File]::WriteAllText($readmePath,$intro+$previous,[Text.UTF8Encoding]::new($false))
$manifestPath=Join-Path $package 'DOSYA_DOGRULAMA.json'
$manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
$manifest.version='2.10.0';$manifest.mobileSharedVersion='1.5.0-demo';$manifest.preparedOn='2026-11-24'
$manifest.files=@(Get-ChildItem -LiteralPath $package -Recurse -File|Where-Object FullName -ne $manifestPath|ForEach-Object{[ordered]@{path=$_.FullName.Substring($package.Length+1).Replace('\','/');bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}})
[IO.File]::WriteAllText($manifestPath,($manifest|ConvertTo-Json -Depth 7),[Text.UTF8Encoding]::new($false))
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
Start-Process -FilePath (Join-Path $installed 'AkilliBayatDemo.exe') -WorkingDirectory $installed -WindowStyle Hidden
Write-Output "ACCOUNT_UPDATE_INSTALLED; private backup: $backup"
