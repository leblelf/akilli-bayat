$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$installed='C:\Users\ghost\AppData\Local\Programs\AkilliBayatDemo'
$package='C:\Users\ghost\Desktop\Akilli_Bayat_Sunum'
$addition=Join-Path $package '08_Vatandas_Platformu_2.8.0'
$demo=Join-Path $repo 'artifacts/platform-package-2.8.0/demo-app'
$setup=Join-Path $repo 'artifacts/platform-package-2.8.0/installer/AkilliBayatDemoSetup-2.8.0.exe'
$publish=Join-Path $repo ('artifacts/admin-platform-final-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
$testLog=Join-Path $repo 'artifacts/platform-design-test.log'
if((Get-Content -LiteralPath $testLog -Raw) -notmatch 'PASS restored-session platform tabs'){throw 'Session restoration regression test required.'}
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
& (Join-Path $repo 'admin_desktop/publish.ps1') -DotNet (Join-Path $repo '.tools/dotnet-10.0.403/dotnet.exe') -OutputDirectory $publish
if((Get-Item -LiteralPath (Join-Path $publish 'AkilliBayatAdmin.exe')).VersionInfo.FileVersion -ne '2.8.0.0'){throw 'Version mismatch.'}
$backup=Join-Path 'C:\Users\ghost\AppData\Local\AkilliBayat\Backups' ('platform-ui-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup|Out-Null
& icacls.exe $backup '/inheritance:r' '/grant:r' "$env:USERDOMAIN\$($env:USERNAME):(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
if($LASTEXITCODE -ne 0){throw 'Backup protection failed.'}
Copy-Item -LiteralPath (Join-Path $installed 'desktop') -Destination $backup -Recurse
Copy-Item -LiteralPath $setup,(Join-Path $addition '04_Kaynak/Akilli_Bayat_Kaynak_2.8.0.zip'),(Join-Path $package 'DOSYA_DOGRULAMA.json') -Destination $backup
foreach($file in Get-ChildItem -LiteralPath $publish -Recurse -File){
 $target=Join-Path $demo ('desktop/'+$file.FullName.Substring($publish.Length+1))
 New-Item -ItemType Directory -Path (Split-Path $target) -Force|Out-Null
 Copy-Item -LiteralPath $file.FullName -Destination $target -Force
}
Copy-Item -LiteralPath (Join-Path $repo 'docs/VATANDAS_PLATFORMU_280.md') -Destination $demo -Force
& 'C:\Users\ghost\AppData\Local\Programs\Inno Setup 6\ISCC.exe' '/Q' "/DDemoSource=$demo" "/DDemoOutput=$(Split-Path $setup)" '/DDemoVersion=2.8.0' (Join-Path $repo 'demo/installer.iss')
if($LASTEXITCODE -ne 0){throw 'Installer rebuild failed.'}
# Only the user-approved installed application is closed. No database/session file is replaced.
foreach($process in Get-Process AkilliBayatAdmin -ErrorAction SilentlyContinue | Where-Object Path -eq (Join-Path $installed 'desktop/AkilliBayatAdmin.exe')){
 if(!$process.CloseMainWindow() -or !$process.WaitForExit(15000)){throw 'Application did not close; update cancelled.'}
}
for($i=0;$i -lt 60;$i++){
 if(!(Get-NetTCPConnection -State Listen -LocalPort 4100,47117 -ErrorAction SilentlyContinue)){break}
 Start-Sleep -Milliseconds 500
}
if(Get-NetTCPConnection -State Listen -LocalPort 4100,47117 -ErrorAction SilentlyContinue){throw 'Demo host is still running.'}
foreach($file in Get-ChildItem -LiteralPath $publish -Recurse -File){
 $target=[IO.Path]::GetFullPath((Join-Path $installed ('desktop/'+$file.FullName.Substring($publish.Length+1))))
 if(!$target.StartsWith($installed+'\desktop\',[StringComparison]::OrdinalIgnoreCase)){throw 'Invalid desktop target.'}
 New-Item -ItemType Directory -Path (Split-Path $target) -Force|Out-Null
 Copy-Item -LiteralPath $file.FullName -Destination $target -Force
}
Copy-Item -LiteralPath $setup -Destination (Join-Path $addition '01_Kurulum') -Force
Copy-Item -LiteralPath (Join-Path $repo 'docs/VATANDAS_PLATFORMU_280.md') -Destination (Join-Path $addition '02_Kilavuz') -Force
Copy-Item -LiteralPath $testLog -Destination (Join-Path $addition '03_Test_Kanitlari') -Force
Get-ChildItem -LiteralPath (Join-Path $repo 'artifacts/platform-review') -Filter '*.png' | Copy-Item -Destination (Join-Path $addition '03_Test_Kanitlari') -Force
# Replace only these known source entries inside the backed-up generated archive.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open((Join-Path $addition '04_Kaynak/Akilli_Bayat_Kaynak_2.8.0.zip'),[IO.Compression.ZipArchiveMode]::Update)
try{
 foreach($relative in @('admin_desktop/ViewModels/MainViewModel.cs','admin_desktop/ViewModels/MainViewModel.Platform.cs','admin_desktop/Views/CitizenPlatformView.xaml','verification/DesignReview/PlatformReview.cs','docs/VATANDAS_PLATFORMU_280.md','delivery/finalize-platform-desktop.ps1')){
  foreach($entry in @($archive.Entries | Where-Object {$_.FullName.Replace('\','/') -eq $relative})){$entry.Delete()}
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,(Join-Path $repo $relative),$relative,[IO.Compression.CompressionLevel]::Optimal)|Out-Null
 }
}finally{$archive.Dispose()}
$shortcutFile='C:\Users\ghost\Desktop\Akıllı Bayat Mobil Sunum.lnk'
if(Test-Path -LiteralPath $shortcutFile){
 Copy-Item -LiteralPath $shortcutFile -Destination $backup
 $shortcut=(New-Object -ComObject WScript.Shell).CreateShortcut($shortcutFile)
 $shortcut.TargetPath=Join-Path $package '06_Ortak_Mobil/02_Bilgisayar/BayatMobilSunum.exe'
 $shortcut.WorkingDirectory=Split-Path $shortcut.TargetPath
 $shortcut.Arguments='';$shortcut.Save()
}
$manifestPath=Join-Path $package 'DOSYA_DOGRULAMA.json'
$manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
$manifest.preparedOn=Get-Date -Format 'yyyy-MM-dd'
$manifest.files=@(Get-ChildItem -LiteralPath $package -Recurse -File|Where-Object FullName -ne $manifestPath|ForEach-Object{[ordered]@{path=$_.FullName.Substring($package.Length+1).Replace('\','/');bytes=$_.Length;sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}})
[IO.File]::WriteAllText($manifestPath,($manifest|ConvertTo-Json -Depth 7),[Text.UTF8Encoding]::new($false))
& (Join-Path $package 'Paketi_Dogrula.ps1') -PackageDirectory $package
if((Get-FileHash -LiteralPath (Join-Path $installed 'desktop/AkilliBayatAdmin.exe')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $demo 'desktop/AkilliBayatAdmin.exe')).Hash){throw 'Installed build does not match installer source.'}
Start-Process -FilePath (Join-Path $installed 'AkilliBayatDemo.exe') -WorkingDirectory $installed -WindowStyle Hidden
Write-Output "DESKTOP_PATCH_READY; private backup: $backup"
