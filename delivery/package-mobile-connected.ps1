param([string]$PresentationRoot='C:\Users\ghost\Desktop\Akilli_Bayat_Sunum')
$ErrorActionPreference='Stop'
$repoRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$artifactRoot=Join-Path $repoRoot 'artifacts/mobile-connected'
$results=Get-Content -LiteralPath (Join-Path $artifactRoot 'verification/results.json') -Raw | ConvertFrom-Json
$offline=Get-Content -LiteralPath (Join-Path $repoRoot 'artifacts/mobile-prototype/verification/results.json') -Raw | ConvertFrom-Json
if(!$results.passed -or $results.checks.Count -lt 13 -or !$offline.passed){throw 'Mobile verification failed; packaging refused.'}
& (Join-Path $PresentationRoot 'Paketi_Dogrula.ps1') -PackageDirectory $PresentationRoot
$manifestPath=Join-Path $PresentationRoot 'DOSYA_DOGRULAMA.json'
$readmePath=Join-Path $PresentationRoot 'ONCE_BUNU_OKUYUN.txt'
$backup=Join-Path $artifactRoot ('previous-package-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup | Out-Null
Copy-Item -LiteralPath $manifestPath,$readmePath -Destination $backup
$oldManifest=Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$target=Join-Path $PresentationRoot '06_Ortak_Mobil'
foreach($directory in @('01_Android','02_Bilgisayar/web','03_Kilavuzlar','04_Ekranlar','05_Kaynak','06_Test_Kanitlari')){New-Item -ItemType Directory -Path (Join-Path $target $directory) -Force | Out-Null}
Copy-Item -LiteralPath (Join-Path $repoRoot 'artifacts/mobile-prototype/Akilli-Bayat-Vatandas-Demo-1.1.0.apk') -Destination (Join-Path $target '01_Android') -Force
Copy-Item -LiteralPath (Join-Path $artifactRoot 'desktop/BayatMobilSunum.exe') -Destination (Join-Path $target '02_Bilgisayar') -Force
Copy-Item -LiteralPath (Join-Path $repoRoot 'mobile_presentation_launcher/shared-gateway.mjs') -Destination (Join-Path $target '02_Bilgisayar') -Force
Get-ChildItem -LiteralPath (Join-Path $artifactRoot 'web') -File | Where-Object {$_.Name -ne 'build-info.json'} | Copy-Item -Destination (Join-Path $target '02_Bilgisayar/web') -Force
Copy-Item -LiteralPath (Join-Path $repoRoot 'docs/ORTAK_MOBIL_SUNUM.md') -Destination (Join-Path $target '03_Kilavuzlar') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'shared-mobile-start-here.txt') -Destination (Join-Path $target 'ONCE_BUNU_OKUYUN.txt') -Force
Get-ChildItem -LiteralPath (Join-Path $artifactRoot 'verification') -Filter '*.png' -File | Copy-Item -Destination (Join-Path $target '04_Ekranlar') -Force
Copy-Item -LiteralPath (Join-Path $artifactRoot 'verification/results.json') -Destination (Join-Path $target '06_Test_Kanitlari/shared-results.json') -Force
Copy-Item -LiteralPath (Join-Path $repoRoot 'artifacts/mobile-prototype/verification/results.json') -Destination (Join-Path $target '06_Test_Kanitlari/offline-results.json') -Force
foreach($name in @('mobile-connected-live-ui-test.log','mobile-connected-android-build.log','mobile-connected-offline-test.log','mobile-connected-e2e.log','mobile-connected-launcher-build.log')){Copy-Item -LiteralPath (Join-Path $repoRoot "artifacts/$name") -Destination (Join-Path $target '06_Test_Kanitlari') -Force}
Copy-Item -LiteralPath (Join-Path $repoRoot 'mobile_android/app/build/reports/lint-results-release.html') -Destination (Join-Path $target '06_Test_Kanitlari/android-lint.html') -Force

# Fresh source addendum, with no private runtime, database, dependency cache or signing material.
$stage=Join-Path $artifactRoot ('source-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
$files=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_app') -File)
$files+=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_android') -File | Where-Object {$_.Name -in @('build.gradle','gradle.properties','settings.gradle')})
$files+=Get-Item -LiteralPath (Join-Path $repoRoot 'mobile_android/app/build.gradle')
$files+=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_android/app/src/main') -Recurse -File | Where-Object {$_.Extension -in @('.xml','.java')})
$files+=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_presentation_launcher') -File | Where-Object {$_.Extension -in @('.cs','.csproj','.mjs')})
foreach($name in @('docs/ORTAK_MOBIL_SUNUM.md','delivery/build-mobile-prototype.mjs','delivery/build-mobile-connected.mjs','delivery/build-mobile-android.ps1','delivery/prepare-android-tools.ps1','delivery/enable-mobile-lan.ps1','delivery/package-mobile-connected.ps1','delivery/shared-mobile-start-here.txt','verification/mobile-connected-browser.mjs','verification/mobile-prototype-browser.mjs','verification/serve-prototype.mjs','verification/check-design.mjs','backend/test/mobile-gateway.test.js','backend/test/mobile-ui.test.js')){$files+=Get-Item -LiteralPath (Join-Path $repoRoot $name)}
foreach($file in $files){$relative=$file.FullName.Substring($repoRoot.Length+1);$destination=Join-Path $stage $relative;New-Item -ItemType Directory -Path (Split-Path $destination) -Force | Out-Null;Copy-Item -LiteralPath $file.FullName -Destination $destination -Force}
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $target '05_Kaynak/Akilli_Bayat_Ortak_Mobil_Kaynak_1.1.0.zip') -Force
$shell=New-Object -ComObject WScript.Shell
foreach($linkPath in @((Join-Path $PresentationRoot 'ORTAK_MOBIL_AC.lnk'),(Join-Path ([Environment]::GetFolderPath('Desktop')) 'Akıllı Bayat Ortak Mobil.lnk'))){
  $link=$shell.CreateShortcut($linkPath);$link.TargetPath=Join-Path $target '02_Bilgisayar/BayatMobilSunum.exe';$link.Arguments='--shared';$link.WorkingDirectory=Join-Path $target '02_Bilgisayar';$link.Description='Vatandaş ve yönetici ortak yerel ağ sunumu';$link.Save()
}
$readme=Get-Content -LiteralPath $readmePath -Raw
$heading="YENİ: ORTAK MOBİL 1.1.0-DEMO`r`nORTAK_MOBIL_AC ile yöneticiye bağlı vatandaş sunumunu açın.`r`nAPK ve rehber: 06_Ortak_Mobil. Telefon ve bilgisayar aynı güvenilir ağda olmalı.`r`nYönetici uygulaması açık kalmalı. Mobilde Kayıt Ol ile demo hesabı oluşturun.`r`n05_Mobil_Prototip önceki bağımsız/çevrimdışı sunumdur; ortak veri için 06'yı kullanın.`r`nOrtak başlatıcı, yönetici kurulumunun Node.js bileşenini kullanır.`r`n`r`n"
if(!$readme.Contains('YENİ: ORTAK MOBİL 1.1.0-DEMO')){[IO.File]::WriteAllText($readmePath,$heading+$readme,[Text.UTF8Encoding]::new($false))}
$entries=@(Get-ChildItem -LiteralPath $PresentationRoot -Recurse -File | Where-Object {$_.FullName -ne $manifestPath} | ForEach-Object {[ordered]@{path=$_.FullName.Substring($PresentationRoot.TrimEnd('\').Length+1).Replace('\','/');bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}})
$manifest=[ordered]@{version=$oldManifest.version;mobilePrototypeVersion='1.0.0-demo';mobileSharedVersion='1.1.0-demo';preparedOn=(Get-Date -Format 'yyyy-MM-dd');purpose='Yönetici, çevrimdışı mobil prototip ve ortak yerel ağ vatandaş sunumu';containsProductionSecrets=$false;containsUserData=$false;containsPublicDemoCredentials=$true;containsBundledDotNetRuntime=$true;files=$entries}
[IO.File]::WriteAllText($manifestPath,($manifest | ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
& (Join-Path $PresentationRoot 'Paketi_Dogrula.ps1') -PackageDirectory $PresentationRoot
Write-Output "SHARED MOBILE READY: $target"
