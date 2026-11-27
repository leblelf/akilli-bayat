$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$demo=Join-Path $repo 'artifacts/platform-package-2.8.0/demo-app'
if(!(Test-Path -LiteralPath (Join-Path $demo 'demo/run-demo.mjs'))){throw 'Verified demo stage required.'}
& (Join-Path $repo '.tools/dotnet-10.0.403/dotnet.exe') publish (Join-Path $repo 'mobile_presentation_launcher/MobilePresentation.csproj') -c Release -o (Join-Path $repo 'artifacts/mobile-launcher-1.3.0')
if($LASTEXITCODE -ne 0){throw 'Mobile launcher build failed.'}
Copy-Item -LiteralPath (Join-Path $repo 'artifacts/mobile-launcher-1.3.0/BayatMobilSunum.exe') -Destination (Join-Path $demo 'mobile') -Force
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts/mobile-prototype/web') -File | Copy-Item -Destination (Join-Path $demo 'mobile/web') -Force
$connected=Join-Path $repo 'artifacts/mobile-connected/web'
foreach($file in (Get-Content -LiteralPath (Join-Path $connected 'connected-build-info.json') -Raw|ConvertFrom-Json).files){Copy-Item -LiteralPath (Join-Path $connected $file) -Destination (Join-Path $demo 'mobile/web') -Force}
foreach($arguments in @('--verify','--shared --verify')){
 $check=Start-Process -FilePath (Join-Path $demo 'mobile/BayatMobilSunum.exe') -ArgumentList $arguments -WindowStyle Hidden -PassThru
 if(!$check.WaitForExit(30000) -or $check.ExitCode -ne 0){throw "Mobile launcher acceptance failed: $arguments"}
}
Write-Output 'PASS native launcher: offline assets including new modules, shared gateway and private-route rejection.'
& 'C:\Users\ghost\AppData\Local\Programs\Inno Setup 6\ISCC.exe' '/Q' "/DDemoSource=$demo" "/DDemoOutput=$(Join-Path $repo 'artifacts/platform-package-2.8.0/installer')" '/DDemoVersion=2.8.0' (Join-Path $repo 'demo/installer.iss')
if($LASTEXITCODE -ne 0){throw 'Installer rebundle failed.'}
Write-Output 'PACKAGE_READY 2.8.0 with both mobile modes'
