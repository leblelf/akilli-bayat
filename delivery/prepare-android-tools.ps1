$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../.tools/mobile-android'))
New-Item -ItemType Directory -Path $root -Force | Out-Null
function Download-Checked($Url, $Path, $Hash) {
  if (-not (Test-Path -LiteralPath $Path)) { Invoke-WebRequest -Uri $Url -OutFile $Path }
  if ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ne $Hash) { throw "Download checksum mismatch: $Path" }
}
$jdk = @(Get-ChildItem -LiteralPath $root -Directory -Filter 'jdk-*' | Where-Object { Test-Path (Join-Path $_.FullName 'bin/javac.exe') })
if (!$jdk.Count) {
  $release = Invoke-RestMethod 'https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=windows'
  $package = $release[0].binary.package
  Download-Checked $package.link (Join-Path $root 'jdk.zip') $package.checksum
  Expand-Archive -LiteralPath (Join-Path $root 'jdk.zip') -DestinationPath $root
  $jdk = @(Get-ChildItem -LiteralPath $root -Directory -Filter 'jdk-*')
}
$env:JAVA_HOME = $jdk[0].FullName
$env:PATH = (Join-Path $env:JAVA_HOME 'bin') + ';' + $env:PATH
$sdk = Join-Path $root 'sdk'
if (!(Test-Path (Join-Path $sdk 'cmdline-tools/latest/bin/sdkmanager.bat'))) {
  Download-Checked 'https://dl.google.com/android/repository/commandlinetools-win-15859902_latest.zip' (Join-Path $root 'commandline.zip') '90ae805d20434428bffcb699c290860f19bb5f66a67e6b330067e3de801fb04a'
  $extract = Join-Path $root 'commandline-extracted'
  Expand-Archive -LiteralPath (Join-Path $root 'commandline.zip') -DestinationPath $extract
  New-Item -ItemType Directory -Path (Join-Path $sdk 'cmdline-tools') -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $extract 'cmdline-tools') -Destination (Join-Path $sdk 'cmdline-tools/latest') -Recurse
}
$manager = Join-Path $sdk 'cmdline-tools/latest/bin/sdkmanager.bat'
1..100 | ForEach-Object { 'y' } | & $manager "--sdk_root=$sdk" --licenses
if ($LASTEXITCODE -ne 0) { throw 'Android SDK license step failed.' }
& $manager "--sdk_root=$sdk" 'platform-tools' 'platforms;android-35' 'build-tools;35.0.0'
if ($LASTEXITCODE -ne 0) { throw 'Android SDK package install failed.' }
if (!(Test-Path (Join-Path $root 'gradle-8.11.1/bin/gradle.bat'))) {
  $hashResponse = (Invoke-WebRequest 'https://services.gradle.org/distributions/gradle-8.11.1-bin.zip.sha256').Content
  $hash = if ($hashResponse -is [byte[]]) { [Text.Encoding]::UTF8.GetString($hashResponse).Trim() } else { ([string]$hashResponse).Trim() }
  Download-Checked 'https://services.gradle.org/distributions/gradle-8.11.1-bin.zip' (Join-Path $root 'gradle.zip') $hash
  Expand-Archive -LiteralPath (Join-Path $root 'gradle.zip') -DestinationPath $root
}
Write-Output 'Android project-local build tools ready. No system-wide installation.'
