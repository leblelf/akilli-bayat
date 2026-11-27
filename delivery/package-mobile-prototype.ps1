param([string]$PresentationRoot='C:\Users\ghost\Desktop\Akilli_Bayat_Sunum')
$ErrorActionPreference='Stop'
$repoRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$artifactRoot=Join-Path $repoRoot 'artifacts/mobile-prototype'
$results=Get-Content -LiteralPath (Join-Path $artifactRoot 'verification/results.json') -Raw | ConvertFrom-Json
if(!$results.passed){throw 'Browser verification failed; packaging refused.'}
& (Join-Path $PresentationRoot 'Paketi_Dogrula.ps1') -PackageDirectory $PresentationRoot
if($LASTEXITCODE -and $LASTEXITCODE -ne 0){throw 'Existing presentation verification failed.'}
$manifestPath=Join-Path $PresentationRoot 'DOSYA_DOGRULAMA.json'
Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $artifactRoot 'previous-presentation-manifest.json') -Force
$oldManifest=Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$target=Join-Path $PresentationRoot '05_Mobil_Prototip'
foreach($directory in @('01_Android','02_Bilgisayar/web','03_Kilavuzlar','04_Ekranlar','05_Kaynak','06_Test_Kanitlari')){
  New-Item -ItemType Directory -Path (Join-Path $target $directory) -Force | Out-Null
}
Copy-Item -LiteralPath (Join-Path $artifactRoot 'Akilli-Bayat-Vatandas-Demo-1.0.0.apk') -Destination (Join-Path $target '01_Android') -Force
Copy-Item -LiteralPath (Join-Path $artifactRoot 'desktop/BayatMobilSunum.exe') -Destination (Join-Path $target '02_Bilgisayar') -Force
Get-ChildItem -LiteralPath (Join-Path $artifactRoot 'web') -File | Copy-Item -Destination (Join-Path $target '02_Bilgisayar/web') -Force
foreach($name in @('MOBIL_SUNUM_REHBERI.md','MOBIL_CANLIYA_GECIS.md','MOBIL_TEST_OZETI.md')){
  Copy-Item -LiteralPath (Join-Path $repoRoot "docs/$name") -Destination (Join-Path $target '03_Kilavuzlar') -Force
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'mobile-start-here.txt') -Destination (Join-Path $target 'ONCE_BUNU_OKUYUN.txt') -Force
Get-ChildItem -LiteralPath (Join-Path $artifactRoot 'verification') -Filter '0*.png' -File | Copy-Item -Destination (Join-Path $target '04_Ekranlar') -Force
Copy-Item -LiteralPath (Join-Path $artifactRoot 'verification/results.json') -Destination (Join-Path $target '06_Test_Kanitlari/browser-results.json') -Force
foreach($name in @('mobile-live-ui-test.log','mobile-android-build.log','mobile-browser-test.log','mobile-launcher-build.log')){Copy-Item -LiteralPath (Join-Path $repoRoot "artifacts/$name") -Destination (Join-Path $target '06_Test_Kanitlari') -Force}
Copy-Item -LiteralPath (Join-Path $repoRoot 'mobile_android/app/build/reports/lint-results-release.html') -Destination (Join-Path $target '06_Test_Kanitlari/android-lint.html') -Force

# Source addendum only. No dependency caches, private database, live configuration or signing key.
$stage=Join-Path $artifactRoot 'source'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
$sourceFiles=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_app') -File)
$sourceFiles+=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_android') -File)
$sourceFiles+=Get-Item -LiteralPath (Join-Path $repoRoot 'mobile_android/app/build.gradle')
$sourceFiles+=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_android/app/src/main') -Recurse -File | Where-Object { $_.Extension -in @('.xml','.java') })
$sourceFiles+=@(Get-ChildItem -LiteralPath (Join-Path $repoRoot 'mobile_presentation_launcher') -File)
$sourceFiles+=@(Get-ChildItem -LiteralPath (Join-Path $target '03_Kilavuzlar') -File)
foreach($name in @('delivery/prepare-android-tools.ps1','delivery/build-mobile-prototype.mjs','delivery/build-mobile-android.ps1','verification/mobile-prototype-browser.mjs','verification/serve-prototype.mjs','verification/check-design.mjs','backend/test/mobile-ui.test.js')){$sourceFiles+=Get-Item -LiteralPath (Join-Path $repoRoot $name)}
foreach($file in $sourceFiles){
  if($file.Name -in @('local.properties') -or $file.Extension -in @('.jks','.keystore')){continue}
  $relative=if($file.FullName.StartsWith($repoRoot,[StringComparison]::OrdinalIgnoreCase)){$file.FullName.Substring($repoRoot.Length+1)}else{'docs/'+$file.Name}
  $destination=Join-Path $stage $relative
  New-Item -ItemType Directory -Path (Split-Path $destination) -Force | Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $destination -Force
}
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $target '05_Kaynak/Akilli_Bayat_Mobil_Kaynak_1.0.0.zip') -Force
$shell=New-Object -ComObject WScript.Shell
foreach($linkPath in @((Join-Path $PresentationRoot 'MOBIL_SUNUMU_AC.lnk'),(Join-Path ([Environment]::GetFolderPath('Desktop')) 'Akıllı Bayat Mobil Sunum.lnk'))){
  $link=$shell.CreateShortcut($linkPath)
  $link.TargetPath=Join-Path $target '02_Bilgisayar/BayatMobilSunum.exe'
  $link.WorkingDirectory=Join-Path $target '02_Bilgisayar'
  $link.Description='Akıllı Bayat vatandaş uygulaması — çevrimdışı mobil sunum'
  $link.Save()
}
# Preserve the admin release metadata. Refresh only the inventory after adding the mobile addendum.
$entries=@(Get-ChildItem -LiteralPath $PresentationRoot -Recurse -File | Where-Object {$_.FullName -ne $manifestPath} | ForEach-Object {
  [ordered]@{path=$_.FullName.Substring($PresentationRoot.TrimEnd('\').Length+1).Replace('\','/');bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}
})
$manifest=[ordered]@{version=$oldManifest.version;mobilePrototypeVersion='1.0.0-demo';preparedOn=(Get-Date -Format 'yyyy-MM-dd');purpose='Yönetici 2.7.4 ve ayrı vatandaş mobil sunum prototipi';containsProductionSecrets=$false;containsUserData=$false;containsPublicDemoCredentials=$true;containsBundledDotNetRuntime=$true;files=$entries}
[IO.File]::WriteAllText($manifestPath,($manifest | ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
& (Join-Path $PresentationRoot 'Paketi_Dogrula.ps1') -PackageDirectory $PresentationRoot
if($LASTEXITCODE -and $LASTEXITCODE -ne 0){throw 'Presentation final inventory verification failed.'}
Write-Output "MOBILE PRESENTATION READY: $target"
