$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$stage=Join-Path $repo 'artifacts/platform-package-2.8.0'
if(Test-Path -LiteralPath $stage){throw 'Use a fresh package directory; existing artifacts are preserved.'}
$demo=Join-Path $stage 'demo-app'
foreach($dir in @('desktop','backend','demo','mobile','mobile/web')){New-Item -ItemType Directory -Path (Join-Path $demo $dir) -Force | Out-Null}
$publish=Join-Path $repo 'artifacts/admin-platform-2.8.0'
if((Get-Item -LiteralPath (Join-Path $publish 'AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne '2.8.0.0'){throw 'Verified desktop publish required.'}
Copy-Item -Path (Join-Path $publish '*') -Destination (Join-Path $demo 'desktop') -Recurse
Copy-Item -LiteralPath (Join-Path $repo 'backend/src'),(Join-Path $repo 'backend/data'),(Join-Path $repo 'backend/package.json'),(Join-Path $repo 'backend/package-lock.json') -Destination (Join-Path $demo 'backend') -Recurse
Get-ChildItem -LiteralPath (Join-Path $repo 'demo') -File | Where-Object Extension -in @('.mjs','.cmd','.vbs','.md') | Copy-Item -Destination (Join-Path $demo 'demo')
Copy-Item -LiteralPath 'C:\Users\ghost\AppData\Local\Programs\AkilliBayatDemo\AkilliBayatDemo.exe' -Destination $demo
Copy-Item -LiteralPath (Join-Path $repo 'artifacts/mobile-launcher-1.3.0/BayatMobilSunum.exe') -Destination (Join-Path $demo 'mobile')
Copy-Item -LiteralPath (Join-Path $repo 'mobile_presentation_launcher/shared-gateway.mjs') -Destination (Join-Path $demo 'mobile')
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts/mobile-prototype/web') -File | Copy-Item -Destination (Join-Path $demo 'mobile/web')
$connectedRoot=Join-Path $repo 'artifacts/mobile-connected/web'
foreach($file in (Get-Content -LiteralPath (Join-Path $connectedRoot 'connected-build-info.json') -Raw|ConvertFrom-Json).files){Copy-Item -LiteralPath (Join-Path $connectedRoot $file) -Destination (Join-Path $demo 'mobile/web') -Force}
Copy-Item -LiteralPath (Join-Path $repo 'docs/VATANDAS_PLATFORMU_280.md') -Destination $demo
Push-Location (Join-Path $demo 'backend')
try { & npm.cmd ci --omit=dev --ignore-scripts --no-audit --no-fund; if($LASTEXITCODE -ne 0){throw 'Dependency preparation failed.'} }
finally {Pop-Location}
& (Join-Path $PSScriptRoot 'verify-demo-package.ps1') -DemoRoot $demo -WorkingDirectory (Join-Path $stage 'private-acceptance') -EvidenceFile (Join-Path $repo 'artifacts/platform-packaged-demo-test.json')
if(Get-ChildItem -LiteralPath $demo -Recurse -Directory -Force | Where-Object Name -eq '.runtime'){throw 'Private runtime must never enter installer.'}
$installer=Join-Path $stage 'installer'
New-Item -ItemType Directory -Path $installer | Out-Null
& 'C:\Users\ghost\AppData\Local\Programs\Inno Setup 6\ISCC.exe' '/Q' "/DDemoSource=$demo" "/DDemoOutput=$installer" '/DDemoVersion=2.8.0' (Join-Path $repo 'demo/installer.iss')
if($LASTEXITCODE -ne 0){throw 'Installer compilation failed.'}
Write-Output "PACKAGE_READY $installer"
