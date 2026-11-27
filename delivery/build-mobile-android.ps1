$ErrorActionPreference='Stop'
$repoRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$toolRoot=Join-Path $repoRoot '.tools/mobile-android'
$env:JAVA_HOME=(Get-ChildItem -LiteralPath $toolRoot -Directory -Filter 'jdk-*' | Select-Object -First 1).FullName
$env:ANDROID_HOME=Join-Path $toolRoot 'sdk'
$env:PATH=(Join-Path $env:JAVA_HOME 'bin')+';'+$env:PATH
$assets=Join-Path $repoRoot 'mobile_android/app/src/main/assets'
& node (Join-Path $PSScriptRoot 'build-mobile-prototype.mjs') $assets
if($LASTEXITCODE -ne 0){throw 'Mobile assets build failed'}
& node (Join-Path $PSScriptRoot 'build-mobile-connected.mjs') $assets
if($LASTEXITCODE -ne 0){throw 'Connected mobile assets build failed'}
$drawables=Join-Path $repoRoot 'mobile_android/app/src/main/res/drawable'
New-Item -ItemType Directory -Path $drawables -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $repoRoot 'mobile_app/icon-192.png') -Destination (Join-Path $drawables 'app_icon.png') -Force
& (Join-Path $toolRoot 'gradle-8.11.1/bin/gradle.bat') -p (Join-Path $repoRoot 'mobile_android') --no-daemon --console plain assembleRelease lintRelease
if($LASTEXITCODE -ne 0){throw 'Android build or lint failed'}
$output=Join-Path $repoRoot 'artifacts/mobile-prototype'
New-Item -ItemType Directory -Path $output -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $repoRoot 'mobile_android/app/build/outputs/apk/release/app-release.apk') -Destination (Join-Path $output 'Akilli-Bayat-Vatandas-Demo-1.5.0.apk') -Force
& (Join-Path $env:ANDROID_HOME 'build-tools/35.0.0/apksigner.bat') verify --verbose (Join-Path $output 'Akilli-Bayat-Vatandas-Demo-1.5.0.apk')
if($LASTEXITCODE -ne 0){throw 'APK signature verification failed'}
