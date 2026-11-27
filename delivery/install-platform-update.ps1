$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$installed='C:\Users\ghost\AppData\Local\Programs\AkilliBayatDemo'
$package='C:\Users\ghost\Desktop\Akilli_Bayat_Sunum'
$shared=Join-Path $package '06_Ortak_Mobil/02_Bilgisayar'
$built=Join-Path $repo 'artifacts/platform-package-2.8.0/demo-app'
$setup=Join-Path $repo 'artifacts/platform-package-2.8.0/installer/AkilliBayatDemoSetup-2.8.0.exe'
$apk=Join-Path $repo 'artifacts/mobile-prototype/Akilli-Bayat-Vatandas-Demo-1.3.0.apk'
foreach($file in @($setup,$apk,(Join-Path $built 'desktop/AkilliBayatAdmin.exe'))){if(!(Test-Path -LiteralPath $file)){throw "Required artifact missing: $file"}}
if((Get-Item -LiteralPath (Join-Path $built 'desktop/AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne '2.8.0.0'){throw 'Desktop version mismatch.'}
if((Get-Content -LiteralPath (Join-Path $repo 'artifacts/platform-full-backend-test.log') -Raw) -notmatch 'pass 150'){throw 'Backend tests missing.'}
foreach($relative in @('artifacts/mobile-connected/verification/results.json','artifacts/mobile-prototype/verification/results.json','artifacts/platform-packaged-demo-test.json')){
 if(!(Get-Content -LiteralPath (Join-Path $repo $relative) -Raw | ConvertFrom-Json).passed){throw "Verification failed: $relative"}
}
$owner=Get-Content -LiteralPath (Join-Path $installed 'demo/.runtime/demo-owner.json') -Raw|ConvertFrom-Json
if($owner.application -ne 'akilli-bayat-demo-v270'){throw 'Installed demo ownership not verified.'}
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
# User explicitly approved graceful close/reopen. Only this installation is in scope.
foreach($process in Get-Process AkilliBayatAdmin -ErrorAction SilentlyContinue | Where-Object Path -eq (Join-Path $installed 'desktop/AkilliBayatAdmin.exe')){
 if(!$process.CloseMainWindow() -or !$process.WaitForExit(15000)){throw 'Desktop did not close; update cancelled.'}
}
for($i=0;$i -lt 30;$i++){
 if(!(Get-NetTCPConnection -State Listen -LocalPort 4100,47117 -ErrorAction SilentlyContinue)){break}
 Start-Sleep -Milliseconds 500
}
if(Get-NetTCPConnection -State Listen -LocalPort 4100,47117 -ErrorAction SilentlyContinue){throw 'API/MongoDB is still running. Consistent backup and update refused.'}
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object {$_.CommandLine -like ('*'+$shared.Replace('/','\')+'\shared-gateway.mjs*')} | ForEach-Object {Stop-Process -Id $_.ProcessId}
Get-Process BayatMobilSunum -ErrorAction SilentlyContinue | Where-Object Path -eq (Join-Path $shared 'BayatMobilSunum.exe') | Stop-Process
$backup=Join-Path 'C:\Users\ghost\AppData\Local\AkilliBayat\Backups' ('platform-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
& icacls.exe $backup '/inheritance:r' '/grant:r' "$env:USERDOMAIN\$($env:USERNAME):(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
if($LASTEXITCODE -ne 0){throw 'Private backup ACL failed.'}
Copy-Item -LiteralPath (Join-Path $installed 'demo') -Destination (Join-Path $backup 'demo') -Recurse
Copy-Item -LiteralPath (Join-Path $installed 'desktop') -Destination (Join-Path $backup 'desktop') -Recurse
Copy-Item -LiteralPath (Join-Path $installed 'backend/src') -Destination (Join-Path $backup 'backend-src') -Recurse
Copy-Item -LiteralPath (Join-Path $shared 'web'),(Join-Path $shared 'shared-gateway.mjs') -Destination $backup -Recurse
Copy-Item -LiteralPath (Join-Path $package 'DOSYA_DOGRULAMA.json'),(Join-Path $package 'ONCE_BUNU_OKUYUN.txt') -Destination $backup
Copy-Item -LiteralPath (Join-Path $package 'MOBIL_SUNUMU_AC.lnk') -Destination $backup
# Copy only verified application files, never replace .runtime, saved credentials,
# signing keys or user profile settings. No record or directory is deleted.
foreach($section in @('desktop','backend/src','demo','mobile')){
 $source=Join-Path $built $section
 foreach($file in Get-ChildItem -LiteralPath $source -Recurse -File){
  $relative=$file.FullName.Substring($source.Length+1)
  if($relative -match '(^|[\\/])\.runtime([\\/]|$)'){throw 'Private data found in build.'}
  $target=[IO.Path]::GetFullPath((Join-Path $installed ($section+'/'+$relative)))
  if(!$target.StartsWith($installed+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Invalid update target.'}
  New-Item -ItemType Directory -Path (Split-Path $target) -Force|Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $target -Force
 }
}
Get-ChildItem -LiteralPath (Join-Path $built 'mobile/web') -File | Copy-Item -Destination (Join-Path $shared 'web') -Force
Copy-Item -LiteralPath (Join-Path $built 'mobile/BayatMobilSunum.exe') -Destination $shared -Force
Copy-Item -LiteralPath (Join-Path $repo 'mobile_presentation_launcher/shared-gateway.mjs') -Destination $shared -Force
$shell=New-Object -ComObject WScript.Shell
$shortcut=$shell.CreateShortcut((Join-Path $package 'MOBIL_SUNUMU_AC.lnk'))
$shortcut.TargetPath=Join-Path $shared 'BayatMobilSunum.exe';$shortcut.Arguments='';$shortcut.WorkingDirectory=$shared;$shortcut.Save()
$addition=Join-Path $package '08_Vatandas_Platformu_2.8.0'
foreach($dir in @('01_Kurulum','02_Kilavuz','03_Test_Kanitlari','04_Kaynak','05_Lisanslar')){New-Item -ItemType Directory -Path (Join-Path $addition $dir) -Force|Out-Null}
Copy-Item -LiteralPath $setup,$apk -Destination (Join-Path $addition '01_Kurulum') -Force
Copy-Item -LiteralPath (Join-Path $repo 'docs/VATANDAS_PLATFORMU_280.md') -Destination (Join-Path $addition '02_Kilavuz') -Force
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts') -File | Where-Object {$_.Name -match '^platform-(full-backend-test|api-test|web-session-test|connected-test|offline-test|design-test|android-build|admin-publish|package-build|mobile-bundle-test)\.log$' -or $_.Name -eq 'platform-packaged-demo-test.json'} | Copy-Item -Destination (Join-Path $addition '03_Test_Kanitlari') -Force
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts/platform-review') -Filter '*.png' | Copy-Item -Destination (Join-Path $addition '03_Test_Kanitlari') -Force
foreach($kind in @('connected','prototype')){Copy-Item -LiteralPath (Join-Path $repo "artifacts/mobile-$kind/verification/results.json") -Destination (Join-Path $addition "03_Test_Kanitlari/mobile-$kind-results.json") -Force}
Copy-Item -LiteralPath (Join-Path $repo 'mobile_app/VENDOR-NOTICES.md'),(Join-Path $repo 'mobile_app/LEAFLET-LICENSE.txt') -Destination (Join-Path $addition '05_Lisanslar') -Force
Copy-Item -LiteralPath (Join-Path $repo '.tools/dotnet-10.0.403/LICENSE.txt'),(Join-Path $repo '.tools/dotnet-10.0.403/ThirdPartyNotices.txt') -Destination (Join-Path $addition '05_Lisanslar') -Force
. (Join-Path $PSScriptRoot 'Common.ps1')
Assert-DeliverySourceSafety
$sources=Get-DeliverySourceFiles
$sources+=Get-ChildItem -LiteralPath (Join-Path $repo 'mobile_android'),(Join-Path $repo 'mobile_presentation_launcher') -Recurse -File | Where-Object {$_.FullName -notmatch '\\(build|bin|obj|\.gradle|\.idea|src\\main\\assets)\\' -and $_.Name -notmatch 'local\.properties|keystore|signing' -and $_.Extension -in @('.java','.kt','.gradle','.properties','.xml','.ps1','.mjs','.cs','.csproj','.md','.json','.bat')}
$stage=Join-Path $repo ('artifacts/platform-source-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage|Out-Null
foreach($file in $sources|Sort-Object FullName -Unique){$target=Join-Path $stage $file.FullName.Substring($repo.Length+1);New-Item -ItemType Directory -Path (Split-Path $target) -Force|Out-Null;Copy-Item -LiteralPath $file.FullName -Destination $target}
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $addition '04_Kaynak/Akilli_Bayat_Kaynak_2.8.0.zip') -Force
$readmePath=Join-Path $package 'ONCE_BUNU_OKUYUN.txt'
$previous=Get-Content -LiteralPath $readmePath -Raw
$intro="GÜNCEL SÜRÜM: Windows 2.8.0 / Android 1.3.0-demo`r`nGüncel kurulum, APK, kullanım ve açık kalan işler: 08_Vatandas_Platformu_2.8.0`r`nKurulu yönetici ve ORTAK_MOBIL_AC ortak verilerle çalışır. Eski klasörlerdeki kurulumlar geçmiş sürümlerdir.`r`nHenüz kurumsal HTTPS sunucu yoktur. Bu paket kurgusal verili sunum içindir; üretim onayı değildir.`r`nAna geliştirme isteğinin tüm üretim maddeleri tamamlanmış değildir. Ayrıntılı kapsam 08/02_Kilavuz içindedir.`r`n`r`n--- ÖNCEKİ SÜRÜM NOTLARI ---`r`n"
[IO.File]::WriteAllText($readmePath,$intro+$previous,[Text.UTF8Encoding]::new($false))
$manifestPath=Join-Path $package 'DOSYA_DOGRULAMA.json'
$manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
$manifest.version='2.8.0';$manifest.mobileSharedVersion='1.3.0-demo';$manifest.preparedOn=Get-Date -Format 'yyyy-MM-dd'
$manifest.files=@(Get-ChildItem -LiteralPath $package -Recurse -File|Where-Object FullName -ne $manifestPath|ForEach-Object{[ordered]@{path=$_.FullName.Substring($package.Length+1).Replace('\','/');bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}})
[IO.File]::WriteAllText($manifestPath,($manifest|ConvertTo-Json -Depth 7),[Text.UTF8Encoding]::new($false))
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
Start-Process -FilePath (Join-Path $installed 'AkilliBayatDemo.exe') -WorkingDirectory $installed -WindowStyle Hidden
$ready=$false
for($i=0;$i -lt 150;$i++){try{$health=(Invoke-RestMethod 'http://127.0.0.1:4100/api/v1/health' -TimeoutSec 2).data;if($health.version -eq '2.8.0' -and $health.demo -and $health.instance -eq 'akilli-bayat-demo-v270'){$ready=$true;break}}catch{};Start-Sleep -Milliseconds 500}
if(!$ready){throw "Updated demo did not start; private backup: $backup"}
Start-Process -FilePath (Join-Path $shared 'BayatMobilSunum.exe') -ArgumentList '--shared' -WorkingDirectory $shared -WindowStyle Hidden
Write-Output "UPDATE_OK Windows 2.8.0 / Android package 1.3.0-demo; private backup: $backup"
