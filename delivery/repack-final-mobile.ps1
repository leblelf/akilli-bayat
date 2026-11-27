$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$stage=Join-Path $repo 'artifacts/final-package-2.10.0'
$demo=Join-Path $stage 'demo-app'
if((Get-Item -LiteralPath (Join-Path $demo 'desktop/AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne '2.10.0.0'){throw 'Verified desktop stage required.'}
if(!(Get-Content -LiteralPath (Join-Path $repo 'artifacts/final-packaged-demo-test.json') -Raw|ConvertFrom-Json).passed){throw 'Packaged API acceptance required.'}
if((Get-Content -LiteralPath (Join-Path $repo 'artifacts/final-full-backend-test.log') -Raw) -notmatch 'pass 165'){throw 'Full backend tests required.'}
foreach($kind in @('prototype','connected')){
 if(!(Get-Content -LiteralPath (Join-Path $repo "artifacts/mobile-$kind/verification/results.json") -Raw|ConvertFrom-Json).passed){throw "Mobile acceptance required: $kind"}
 $source=Join-Path $repo "artifacts/mobile-$kind/web"
 Get-ChildItem -LiteralPath $source -File|Copy-Item -Destination (Join-Path $demo 'mobile/web') -Force
}
Copy-Item -LiteralPath (Join-Path $repo 'docs/TESLIM_2.10.0.txt') -Destination $demo -Force
foreach($argument in @('--verify','--shared --verify')){
 $check=Start-Process -FilePath (Join-Path $demo 'mobile/BayatMobilSunum.exe') -ArgumentList $argument -WindowStyle Hidden -PassThru
 if(!$check.WaitForExit(30000) -or $check.ExitCode -ne 0){throw 'Mobile launcher verification failed.'}
}
& 'C:\Users\ghost\AppData\Local\Programs\Inno Setup 6\ISCC.exe' '/Q' "/DDemoSource=$demo" "/DDemoOutput=$stage\installer" '/DDemoVersion=2.10.0' (Join-Path $repo 'demo/installer.iss')
if($LASTEXITCODE -ne 0){throw 'Installer compilation failed.'}
Write-Output 'FINAL_PACKAGE_READY 2.10.0 / 1.5.0-demo'
