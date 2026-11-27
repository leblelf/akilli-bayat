$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$package='C:\Users\ghost\Desktop\Akilli_Bayat_Sunum'
$addition=Join-Path $package '07_Adres_Anket_Guncellemesi'
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
$result=Get-Content -LiteralPath (Join-Path $repo 'artifacts/mobile-connected/verification/results.json') -Raw|ConvertFrom-Json
if(!$result.passed){throw 'Connected verification failed.'}
Copy-Item -LiteralPath (Join-Path $repo 'artifacts/mobile-connected/web/connected.html') -Destination (Join-Path $package '06_Ortak_Mobil/02_Bilgisayar/web/connected.html') -Force
Copy-Item -LiteralPath (Join-Path $repo 'artifacts/mobile-prototype/Akilli-Bayat-Vatandas-Demo-1.2.0.apk') -Destination (Join-Path $addition '01_Android') -Force
foreach($name in @('address-survey-connected-test.log','address-survey-android-build.log')){Copy-Item -LiteralPath (Join-Path $repo ('artifacts/'+$name)) -Destination (Join-Path $addition '03_Test_Kanitlari') -Force}
Copy-Item -LiteralPath (Join-Path $repo 'artifacts/mobile-connected/installed-verification/results.json') -Destination (Join-Path $addition '03_Test_Kanitlari/installed-read-only-results.json') -Force
$stage=Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts') -Directory -Filter 'address-survey-source-*'|Sort-Object CreationTime -Descending|Select-Object -First 1
if(!$stage -or !$stage.FullName.StartsWith($repo+'\artifacts\') -or $stage.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Source staging directory invalid.'}
Copy-Item -LiteralPath (Join-Path $repo 'delivery/build-mobile-connected.mjs') -Destination (Join-Path $stage.FullName 'delivery/build-mobile-connected.mjs') -Force
Compress-Archive -Path (Join-Path $stage.FullName '*') -DestinationPath (Join-Path $addition '04_Kaynak/Adres_Anket_Kaynak_2.7.5.zip') -Force
$manifestPath=Join-Path $package 'DOSYA_DOGRULAMA.json';$manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
$manifest.files=@(Get-ChildItem -LiteralPath $package -Recurse -File|Where-Object FullName -ne $manifestPath|ForEach-Object {[ordered]@{path=$_.FullName.Substring($package.Length+1).Replace('\','/');bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}})
[IO.File]::WriteAllText($manifestPath,($manifest|ConvertTo-Json -Depth 7),[Text.UTF8Encoding]::new($false))
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
