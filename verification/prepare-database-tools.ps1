param([Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference='Stop'
$Destination=[IO.Path]::GetFullPath($Destination)
if(Test-Path -LiteralPath $Destination){throw 'A fresh tools directory is required.'}
New-Item -ItemType Directory -Path $Destination|Out-Null
$archive=Join-Path $Destination 'tools.zip'
Invoke-WebRequest -Uri 'https://fastdl.mongodb.org/tools/db/mongodb-database-tools-windows-x86_64-100.20.1.zip' -OutFile $archive
$expected='5A1A8AA2C87CA0685FFDCAD403601B110D495D44AFE579473B8F75EC46621C80'
if((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expected){throw 'MongoDB Database Tools checksum mismatch.'}
Expand-Archive -LiteralPath $archive -DestinationPath $Destination
$directory=Join-Path $Destination 'mongodb-database-tools-windows-x86_64-100.20.1/bin'
if(!(Test-Path -LiteralPath (Join-Path $directory 'mongodump.exe'))){throw 'mongodump executable missing.'}
if($env:GITHUB_ENV){"MONGODB_TOOLS_DIRECTORY=$directory" | Out-File -LiteralPath $env:GITHUB_ENV -Append -Encoding utf8}
Write-Output $directory
