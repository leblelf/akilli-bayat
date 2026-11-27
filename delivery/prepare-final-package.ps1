param([string]$Version='2.11.1',[switch]$Standalone)
$ErrorActionPreference='Stop'
if($Version -notmatch '^\d+\.\d+\.\d+$'){throw 'Invalid release version.'}
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$stage=Join-Path $repo ('artifacts/final-package-'+$Version+$(if($Standalone){'-standalone'}else{''}))
if(Test-Path -LiteralPath $stage){throw 'Fresh package directory required; existing artifacts are preserved.'}
$demo=Join-Path $stage 'demo-app'
foreach($dir in @('desktop','backend','demo','mobile/web','licenses')){New-Item -ItemType Directory -Path (Join-Path $demo $dir) -Force|Out-Null}
$publish=Join-Path $repo ('artifacts/admin-final-'+$Version)
if((Get-Item -LiteralPath (Join-Path $publish 'AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne ($Version+'.0')){throw 'Matching verified desktop publish required.'}
Get-ChildItem -LiteralPath $publish | Copy-Item -Destination (Join-Path $demo 'desktop') -Recurse
Copy-Item -LiteralPath (Join-Path $repo 'backend/src'),(Join-Path $repo 'backend/data'),(Join-Path $repo 'backend/package.json'),(Join-Path $repo 'backend/package-lock.json') -Destination (Join-Path $demo 'backend') -Recurse
Get-ChildItem -LiteralPath (Join-Path $repo 'demo') -File | Where-Object Extension -in @('.mjs','.cmd','.vbs','.md') | Copy-Item -Destination (Join-Path $demo 'demo')
$launcher=Join-Path $repo ('artifacts/launcher-final-'+$Version+'/AkilliBayatDemo.exe')
if((Get-Item -LiteralPath $launcher).VersionInfo.FileVersion -ne ($Version+'.0')){throw 'Matching verified launcher publish required.'}
Copy-Item -LiteralPath $launcher -Destination $demo
Copy-Item -LiteralPath (Join-Path $repo 'artifacts/mobile-launcher-1.5.0/BayatMobilSunum.exe'),(Join-Path $repo 'mobile_presentation_launcher/shared-gateway.mjs') -Destination (Join-Path $demo 'mobile')
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts/mobile-prototype/web') -File | Copy-Item -Destination (Join-Path $demo 'mobile/web')
$connected=Join-Path $repo 'artifacts/mobile-connected/web'
foreach($file in (Get-Content -LiteralPath (Join-Path $connected 'connected-build-info.json') -Raw|ConvertFrom-Json).files){Copy-Item -LiteralPath (Join-Path $connected $file) -Destination (Join-Path $demo 'mobile/web') -Force}
Copy-Item -LiteralPath (Join-Path $repo ('docs/TESLIM_'+$Version+'.txt')) -Destination $demo
if($Standalone){
 $node=(Get-Command node.exe -ErrorAction Stop).Source
 $nodeTarget=Join-Path $demo 'runtime/node'
 New-Item -ItemType Directory -Path $nodeTarget -Force|Out-Null
 Copy-Item -LiteralPath $node -Destination (Join-Path $nodeTarget 'node.exe')
 $mongoRoot='C:\\Program Files\\MongoDB\\Server\\8.3'
 $mongoSource=Join-Path $mongoRoot 'bin/mongod.exe'
 if(-not(Test-Path -LiteralPath $mongoSource -PathType Leaf)){throw 'MongoDB 8.3 runtime source not found; standalone package cannot be prepared.'}
 $mongoTarget=Join-Path $demo 'runtime/mongodb'
 New-Item -ItemType Directory -Path (Join-Path $mongoTarget 'bin') -Force|Out-Null
 Copy-Item -LiteralPath $mongoSource -Destination (Join-Path $mongoTarget 'bin/mongod.exe')
 foreach($license in @('LICENSE-Community.txt','MPL-2','THIRD-PARTY-NOTICES')){Copy-Item -LiteralPath (Join-Path $mongoRoot $license) -Destination $mongoTarget}
 & (Join-Path $nodeTarget 'node.exe') '--version'
 if($LASTEXITCODE -ne 0){throw 'Bundled Node.js runtime failed its self-check.'}
}
Push-Location (Join-Path $demo 'backend')
try{& npm.cmd ci --omit=dev --ignore-scripts --no-audit --no-fund;if($LASTEXITCODE -ne 0){throw 'Dependencies could not be prepared.'}}
finally{Pop-Location}
foreach($dependency in @('sharp','web-push','@simplewebauthn/server')){
 $source=Join-Path $demo ('backend/node_modules/'+$dependency)
 $target=Join-Path $demo ('licenses/'+$dependency.Replace('/','-'))
 New-Item -ItemType Directory -Path $target -Force|Out-Null
 Get-ChildItem -LiteralPath $source -File | Where-Object Name -match '^(LICENSE|COPYING|NOTICE)' | Copy-Item -Destination $target
}
foreach($arguments in @('--verify','--shared --verify')){
 $check=Start-Process -FilePath (Join-Path $demo 'mobile/BayatMobilSunum.exe') -ArgumentList $arguments -WindowStyle Hidden -PassThru
 if(!$check.WaitForExit(30000) -or $check.ExitCode -ne 0){throw "Mobile launcher check failed: $arguments"}
}
$acceptApiPort=if($Standalone){4101}else{4100}
$acceptMongoPort=if($Standalone){47118}else{47117}
& (Join-Path $PSScriptRoot 'verify-demo-package.ps1') -DemoRoot $demo -WorkingDirectory (Join-Path $stage 'private-acceptance') -EvidenceFile (Join-Path $repo 'artifacts/final-packaged-demo-test.json') -Standalone:$Standalone -ApiPort $acceptApiPort -MongoPort $acceptMongoPort
if(Get-ChildItem -LiteralPath $demo -Recurse -Directory -Force | Where-Object Name -eq '.runtime'){throw 'Private runtime must never enter installer.'}
$installer=Join-Path $stage 'installer'
New-Item -ItemType Directory -Path $installer|Out-Null
& 'C:\Users\ghost\AppData\Local\Programs\Inno Setup 6\ISCC.exe' '/Q' "/DDemoSource=$demo" "/DDemoOutput=$installer" "/DDemoVersion=$Version" (Join-Path $repo 'demo/installer.iss')
if($LASTEXITCODE -ne 0){throw 'Installer compilation failed.'}
Write-Output (if($Standalone){'STANDALONE_PACKAGE_READY '}else{'ACCOUNT_PACKAGE_READY '} + $installer)
