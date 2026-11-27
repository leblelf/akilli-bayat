$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$installed='C:\Users\ghost\AppData\Local\Programs\AkilliBayatDemo'
$package='C:\Users\ghost\Desktop\Akilli_Bayat_Sunum'
$shared=Join-Path $package '06_Ortak_Mobil/02_Bilgisayar'
$publish=Join-Path $repo 'artifacts/admin-address-survey-2.7.5'
$apk=Join-Path $repo 'artifacts/mobile-prototype/Akilli-Bayat-Vatandas-Demo-1.2.0.apk'
if(!(Test-Path -LiteralPath $apk) -or (Get-Item -LiteralPath (Join-Path $publish 'AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne '2.7.5.0'){throw 'New binaries are not ready.'}
if((Get-Content -LiteralPath (Join-Path $repo 'artifacts/address-survey-full-backend-test.log') -Raw) -notmatch 'pass 128'){throw 'Backend verification missing.'}
$health=(Invoke-RestMethod 'http://127.0.0.1:4100/api/v1/health').data
if(!$health.demo -or $health.instance -ne 'akilli-bayat-demo-v270'){throw 'Installed demo identity is not verified.'}
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
$backup=Join-Path 'C:\Users\ghost\AppData\Local\AkilliBayat\Backups' ('address-survey-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
# User approved restart. Close only this installation's desktop and this presentation's gateway.
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object {$_.CommandLine -like ('*'+$shared.Replace('/','\')+'\shared-gateway.mjs*')} | ForEach-Object {Stop-Process -Id $_.ProcessId}
Get-Process BayatMobilSunum -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq (Join-Path $shared 'BayatMobilSunum.exe')} | Stop-Process
$desktop=Get-Process AkilliBayatAdmin -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq (Join-Path $installed 'desktop/AkilliBayatAdmin.exe')}
foreach($process in $desktop){if(!$process.CloseMainWindow()){throw 'Desktop did not accept graceful close.'};if(!$process.WaitForExit(15000)){throw 'Desktop still running; files not replaced.'}}
for($i=0;$i -lt 30;$i++){if(!(Get-NetTCPConnection -State Listen -LocalPort 4100,47117 -ErrorAction SilentlyContinue)){break};Start-Sleep -Milliseconds 500}
if(Get-NetTCPConnection -State Listen -LocalPort 4100,47117 -ErrorAction SilentlyContinue){throw 'Demo API or database is still running; backup refused.'}
# Offline consistent backup stays private and is never put in the shareable presentation folder.
Copy-Item -LiteralPath (Join-Path $installed 'demo/.runtime') -Destination (Join-Path $backup 'runtime') -Recurse
Copy-Item -LiteralPath (Join-Path $installed 'desktop') -Destination (Join-Path $backup 'desktop') -Recurse
Copy-Item -LiteralPath (Join-Path $installed 'backend/src') -Destination (Join-Path $backup 'backend-src') -Recurse
Copy-Item -LiteralPath (Join-Path $shared 'web'),(Join-Path $shared 'shared-gateway.mjs') -Destination $backup -Recurse
Copy-Item -LiteralPath (Join-Path $package 'DOSYA_DOGRULAMA.json'),(Join-Path $package 'ONCE_BUNU_OKUYUN.txt') -Destination $backup
$backendFiles=@('app.js','routes/public.js','routes/requests.js','routes/citizen.js','routes/admin-content.js','models/municipality-request.js','validation/request.js','utils/object-access.js','services/survey-results.js')
foreach($file in $backendFiles){$destination=[IO.Path]::GetFullPath((Join-Path $installed ('backend/src/'+$file)));if(!$destination.StartsWith($installed+'\')){throw 'Unexpected update target.'};Copy-Item -LiteralPath (Join-Path $repo ('backend/src/'+$file)) -Destination $destination -Force}
foreach($file in Get-ChildItem -LiteralPath $publish -Recurse -File){$target=Join-Path $installed ('desktop/'+$file.FullName.Substring($publish.Length+1));New-Item -ItemType Directory -Path (Split-Path $target) -Force | Out-Null;Copy-Item -LiteralPath $file.FullName -Destination $target -Force}
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts/mobile-connected/web') -File | Where-Object Name -ne 'build-info.json' | Copy-Item -Destination (Join-Path $shared 'web') -Force
Copy-Item -LiteralPath (Join-Path $repo 'mobile_presentation_launcher/shared-gateway.mjs') -Destination $shared -Force

$addition=Join-Path $package '07_Adres_Anket_Guncellemesi'
foreach($dir in @('01_Android','02_Kilavuz','03_Test_Kanitlari','04_Kaynak')){New-Item -ItemType Directory -Path (Join-Path $addition $dir) -Force | Out-Null}
Copy-Item -LiteralPath $apk -Destination (Join-Path $addition '01_Android') -Force
Copy-Item -LiteralPath (Join-Path $repo 'docs/VATANDAS_PLATFORMU_GELISTIRME_DURUMU.md'),(Join-Path $repo 'docs/ADRES_ANKET_275.md') -Destination (Join-Path $addition '02_Kilavuz') -Force
foreach($name in @('address-survey-full-backend-test.log','address-survey-api-test.log','address-survey-mobile-test.log','address-survey-connected-test.log','address-survey-offline-test.log','address-survey-design-test.log','address-survey-android-build.log','address-survey-admin-publish.log')){Copy-Item -LiteralPath (Join-Path $repo ('artifacts/'+$name)) -Destination (Join-Path $addition '03_Test_Kanitlari') -Force}
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts/address-survey-review') -Filter '*.png' | Copy-Item -Destination (Join-Path $addition '03_Test_Kanitlari') -Force
# Updated source addendum. No installed runtime, credentials, signing key or dependencies.
$stage=Join-Path $repo ('artifacts/address-survey-source-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
$files=@(Get-ChildItem -LiteralPath (Join-Path $repo 'mobile_app') -File)
$files+=@(Get-ChildItem -LiteralPath (Join-Path $repo 'backend/src') -Recurse -File)
$files+=@(Get-ChildItem -LiteralPath (Join-Path $repo 'admin_desktop') -Recurse -File | Where-Object {$_.FullName -notmatch '\\(bin|obj)\\' -and $_.Extension -in @('.cs','.xaml','.csproj')})
foreach($relative in @('mobile_android/app/build.gradle','delivery/build-mobile-android.ps1','mobile_presentation_launcher/shared-gateway.mjs','backend/test/address-survey.test.js','backend/test/mobile-ui.test.js','verification/mobile-connected-browser.mjs','verification/mobile-prototype-browser.mjs','verification/DesignReview/SurveyReview.cs','docs/VATANDAS_PLATFORMU_GELISTIRME_DURUMU.md','docs/ADRES_ANKET_275.md')){$files+=Get-Item -LiteralPath (Join-Path $repo $relative)}
foreach($file in $files){$dest=Join-Path $stage $file.FullName.Substring($repo.Length+1);New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null;Copy-Item -LiteralPath $file.FullName -Destination $dest -Force}
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $addition '04_Kaynak/Adres_Anket_Kaynak_2.7.5.zip') -Force
$readmePath=Join-Path $package 'ONCE_BUNU_OKUYUN.txt';$readme=Get-Content -LiteralPath $readmePath -Raw
[IO.File]::WriteAllText($readmePath,"GÜNCEL: Yönetici 2.7.5 / Ortak mobil 1.2.0-demo`r`nMahalle-sokak seçimi ve anket sonuçları eklendi. Güncel Android APK ve rehber: 07_Adres_Anket_Guncellemesi.`r`nKurulu yönetici uygulaması ve ORTAK_MOBIL_AC günceldir. Önceki kurulum/APK dosyaları geçmiş sürümlerdir.`r`nYeni geniş kapsamlı platform isteği henüz tamamlanmış değildir; durum raporu 07/02_Kilavuz içindedir.`r`n`r`n"+$readme,[Text.UTF8Encoding]::new($false))
$manifestPath=Join-Path $package 'DOSYA_DOGRULAMA.json';$manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
$manifest.version='2.7.5';$manifest.mobileSharedVersion='1.2.0-demo';$manifest.preparedOn=Get-Date -Format 'yyyy-MM-dd'
$manifest.files=@(Get-ChildItem -LiteralPath $package -Recurse -File | Where-Object FullName -ne $manifestPath | ForEach-Object {[ordered]@{path=$_.FullName.Substring($package.Length+1).Replace('\','/');bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}})
[IO.File]::WriteAllText($manifestPath,($manifest|ConvertTo-Json -Depth 7),[Text.UTF8Encoding]::new($false))
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
Start-Process -FilePath (Join-Path $installed 'AkilliBayatDemo.exe') -WorkingDirectory $installed -WindowStyle Hidden
for($i=0;$i -lt 40;$i++){try{if((Invoke-RestMethod 'http://127.0.0.1:4100/api/v1/health' -TimeoutSec 2).data.version -eq '2.7.5'){break}}catch{};Start-Sleep -Milliseconds 500}
if((Invoke-RestMethod 'http://127.0.0.1:4100/api/v1/health').data.version -ne '2.7.5'){throw 'Updated demo did not become healthy; private backup is available.'}
Start-Process -FilePath (Join-Path $shared 'BayatMobilSunum.exe') -ArgumentList '--shared' -WorkingDirectory $shared -WindowStyle Hidden
Write-Output "UPDATE_OK 2.7.5 / 1.2.0; private backup: $backup"
