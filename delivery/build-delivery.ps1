param(
  [Parameter(Mandatory=$true)][string]$VerificationDirectory,
  [string]$DotNet = 'dotnet',
  [string]$Iscc,
  [string]$Destination
)
. (Join-Path $PSScriptRoot 'Common.ps1')
Add-Type -AssemblyName System.IO.Compression.FileSystem
$version = Get-DeliveryVersion
Assert-DeliverySourceSafety
Assert-DeliverySourceCompleteness
$evidence = Get-Content -LiteralPath (Join-Path $VerificationDirectory 'test-results.json') -Raw | ConvertFrom-Json
if (-not $evidence.passed -or $evidence.version -ne $version -or $evidence.sourceSha256 -ne (Get-DeliveryFingerprint)) {
  throw 'The current source must pass verify-release.ps1 before packaging.'
}
if (-not $Destination) { $Destination = Join-Path ([Environment]::GetFolderPath('Desktop')) ("Akilli_Bayat_Teslim_" + $version + '_' + (Get-Date -Format 'yyyyMMdd')) }
$Destination = [IO.Path]::GetFullPath($Destination)
$zipPath = $Destination + '.zip'
if ((Test-Path -LiteralPath $Destination) -or (Test-Path -LiteralPath $zipPath)) { throw 'Delivery target already exists. Use a new name; existing packages are preserved.' }
$DotNet = (Get-Command $DotNet -ErrorAction Stop).Source
if (-not $Iscc) { $Iscc = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Programs\Inno Setup 6\ISCC.exe' }
if (-not (Test-Path -LiteralPath $Iscc)) { throw 'Inno Setup 6 compiler is required.' }
$stage = Join-Path $script:RepositoryRoot ('artifacts\delivery-' + $version + '-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (Test-Path -LiteralPath $stage) { throw 'Use a new staging directory.' }
New-Item -ItemType Directory -Path $stage | Out-Null
$publish = Join-Path $stage 'publish'
& (Join-Path $script:RepositoryRoot 'admin_desktop\publish.ps1') -DotNet $DotNet -OutputDirectory $publish
$exe = Join-Path $publish 'AkilliBayatAdmin.exe'
if ((Get-Item -LiteralPath $exe).VersionInfo.FileVersion -ne ($version + '.0')) { throw 'Published version mismatch.' }
foreach ($file in Get-ChildItem -LiteralPath $publish -Recurse -File) {
  $relative = $file.FullName.Substring($publish.Length + 1).Replace('\','/')
  if ($relative -notmatch '^(AkilliBayatAdmin\.exe|[^/]+\.dll|AkilliBayatAdmin\.(deps|runtimeconfig)\.json|runtimes/.+\.dll|Assets/[^/]+\.(jpg|png|ico)|Assets/Map/(index\.html|map\.(js|css)|vendor/(leaflet\.(js|css)|LICENSE|README\.md))|[^/]+\.xml)$') { throw "Unexpected publish file: $relative" }
}
$installerStage = Join-Path $stage 'installer'
New-Item -ItemType Directory -Path $installerStage | Out-Null
& $Iscc '/Q' "/DMyAppVersion=$version" "/DPublishDir=$publish" "/DDeliveryOutput=$installerStage" (Join-Path $script:RepositoryRoot 'admin_desktop\installer\AkilliBayatAdmin.iss')
if ($LASTEXITCODE -ne 0) { throw 'Installer compilation failed.' }
$installer = Join-Path $installerStage ("AkilliBayatAdminSetup-$version.exe")
if (-not (Test-Path -LiteralPath $installer)) { throw 'Installer is missing.' }
New-Item -ItemType Directory -Path $Destination | Out-Null
$folders = @('01_Windows_Kurulum','02_Tasinabilir_Windows','03_Kaynak_Kod','04_Belgeler','05_Onizleme','06_Test_Kanitlari','07_Lisanslar')
foreach ($folder in $folders) { New-Item -ItemType Directory -Path (Join-Path $Destination $folder) | Out-Null }
Copy-Item -LiteralPath $installer -Destination (Join-Path $Destination '01_Windows_Kurulum')
foreach ($file in Get-ChildItem -LiteralPath $publish -Recurse -File | Where-Object Extension -ne '.xml') {
  $target = Join-Path (Join-Path $Destination '02_Tasinabilir_Windows') $file.FullName.Substring($publish.Length + 1)
  New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $target
}
$sourceStage = Join-Path $stage 'source'
New-Item -ItemType Directory -Path $sourceStage | Out-Null
$sourceFiles = Get-DeliverySourceFiles
foreach ($file in $sourceFiles) {
  $target = Join-Path $sourceStage $file.FullName.Substring($script:RepositoryRoot.Length + 1)
  New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $target
}
[IO.Compression.ZipFile]::CreateFromDirectory($sourceStage, (Join-Path $Destination '03_Kaynak_Kod\Akilli_Bayat_Kaynak_Kod.zip'))
Copy-Item -Path (Join-Path $script:RepositoryRoot ("docs\$version\*.md")) -Destination (Join-Path $Destination '04_Belgeler')
(Get-Content -LiteralPath (Join-Path $PSScriptRoot 'DEMO_TESLIM_OKU.txt') -Raw).Replace('@VERSION@', $version) | Set-Content -LiteralPath (Join-Path $Destination 'ONCE_BUNU_OKUYUN.txt') -Encoding UTF8
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'verify-package.ps1') -Destination (Join-Path $Destination 'Paketi_Dogrula.ps1')
foreach ($image in @('reference-shell-light-1440x900.png','reference-shell-dark-1440x900.png','personnel-light.png','requests-light.png','search-shell-light-1440x900.png','search-shell-dark-1440x900.png','workspace-shell-light-1440x900.png','workspace-shell-dark-1440x900.png')) {
  Copy-Item -LiteralPath (Join-Path $script:RepositoryRoot ('verification\design-review\' + $image)) -Destination (Join-Path $Destination '05_Onizleme')
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Onizleme.html') -Destination (Join-Path $Destination '05_Onizleme')
Copy-Item -Path (Join-Path $VerificationDirectory '*') -Destination (Join-Path $Destination '06_Test_Kanitlari') -Recurse
$licenseFolder = Join-Path $Destination '07_Lisanslar'
foreach ($notice in @('LICENSE.txt','ThirdPartyNotices.txt')) {
  Copy-Item -LiteralPath (Join-Path (Split-Path -Parent $DotNet) $notice) -Destination (Join-Path $licenseFolder ('dotnet-' + $notice))
}
$nugetRoot = Join-Path ([Environment]::GetFolderPath('UserProfile')) '.nuget\packages'
foreach ($entry in @(@('microsoft.web.webview2','1.0.4314.35','LICENSE.txt'),@('microsoft.web.webview2','1.0.4314.35','NOTICE.txt'),@('communitytoolkit.mvvm','8.4.0','License.md'),@('communitytoolkit.mvvm','8.4.0','ThirdPartyNotices.txt'))) {
  $licensePath = Join-Path $nugetRoot ($entry -join '\')
  Copy-Item -LiteralPath $licensePath -Destination (Join-Path $licenseFolder ($entry[0] + '-' + $entry[2]))
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'THIRD_PARTY_NOTICES.md') -Destination $licenseFolder
Copy-Item -LiteralPath (Join-Path $script:RepositoryRoot 'admin_desktop\Assets\Map\vendor\LICENSE') -Destination (Join-Path $licenseFolder 'Leaflet-LICENSE.txt')
# Separate demo tree: no existing runtime, .env, credentials or real private storage is copied.
$demoRoot = Join-Path $Destination '08_Demo'
New-Item -ItemType Directory -Path $demoRoot | Out-Null
& $DotNet publish (Join-Path $script:RepositoryRoot 'demo\launcher\AkilliBayatDemoLauncher.csproj') -c Release -o (Join-Path $stage 'launcher')
if ($LASTEXITCODE -ne 0) { throw 'Silent Windows launcher publish failed.' }
Copy-Item -LiteralPath (Join-Path $stage 'launcher\AkilliBayatDemo.exe') -Destination $demoRoot
& (Join-Path $script:RepositoryRoot 'verification\verify-launcher.ps1') -Executable (Join-Path $demoRoot 'AkilliBayatDemo.exe') -WorkingDirectory (Join-Path $stage 'launcher acceptance') | Tee-Object -FilePath (Join-Path $Destination '06_Test_Kanitlari\native-launcher.log')
Copy-Item -LiteralPath (Join-Path $Destination '02_Tasinabilir_Windows') -Destination (Join-Path $demoRoot 'desktop') -Recurse
foreach ($file in $sourceFiles | Where-Object { $_.FullName -like '*\backend\src\*' -or ($_.FullName -like '*\demo\*' -and $_.FullName -notlike '*\demo\launcher\*') -or $_.FullName -in @((Join-Path $script:RepositoryRoot 'backend\package.json'),(Join-Path $script:RepositoryRoot 'backend\package-lock.json')) }) {
  $relative = $file.FullName.Substring($script:RepositoryRoot.Length + 1)
  $target = Join-Path $demoRoot $relative
  New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $target
}
Push-Location (Join-Path $demoRoot 'backend')
try { & npm.cmd ci --omit=dev --ignore-scripts; if ($LASTEXITCODE -ne 0) { throw 'Demo production dependencies could not be prepared.' } }
finally { Pop-Location }
& (Join-Path $PSScriptRoot 'verify-demo-package.ps1') -DemoRoot $demoRoot -WorkingDirectory (Join-Path $stage 'demo-acceptance') -EvidenceFile (Join-Path $Destination '06_Test_Kanitlari\packaged-demo-acceptance.json')
& $Iscc '/Q' "/DDemoSource=$demoRoot" "/DDemoOutput=$installerStage" "/DDemoVersion=$version" (Join-Path $script:RepositoryRoot 'demo\installer.iss')
if ($LASTEXITCODE -ne 0) { throw 'Isolated demo installer compilation failed.' }
Copy-Item -LiteralPath (Join-Path $installerStage "AkilliBayatDemoSetup-$version.exe") -Destination (Join-Path $Destination '01_Windows_Kurulum')
$packageMetadata = [ordered]@{ product='Akilli Bayat'; version=$version; createdUtc=[DateTimeOffset]::UtcNow.ToString('o'); status='technical-handoff-not-production-approved'; centralServerConfigured=$false; signedInstaller=$false; verifiedSourceSha256=$evidence.sourceSha256; installerSha256=(Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash; files=@() }
$packageMetadata.files = @(Get-ChildItem -LiteralPath $Destination -Recurse -File | Sort-Object FullName | ForEach-Object { [ordered]@{ path=$_.FullName.Substring($Destination.Length + 1).Replace('\','/'); bytes=$_.Length; sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() } })
$packageMetadata | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $Destination 'DOSYA_DOGRULAMA.json') -Encoding UTF8
& (Join-Path $Destination 'Paketi_Dogrula.ps1') -PackageDirectory $Destination
[IO.Compression.ZipFile]::CreateFromDirectory($Destination, $zipPath)
$archive = [IO.Compression.ZipFile]::OpenRead($zipPath)
try { if ($archive.Entries.Count -lt $packageMetadata.files.Count + 1) { throw 'Delivery archive has missing files.' } }
finally { $archive.Dispose() }
(Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant() | Set-Content -LiteralPath ($zipPath + '.sha256') -Encoding ASCII
Write-Output "Delivery folder: $Destination"
Write-Output "Delivery ZIP: $zipPath"
