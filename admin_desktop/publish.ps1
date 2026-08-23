param(
  [string]$Configuration = "Release"
)

$ErrorActionPreference = "Stop"
$projectDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
$publishDirectory = Join-Path $projectDirectory "publish"

dotnet publish (Join-Path $projectDirectory "AkilliBayatAdmin.csproj") `
  -c $Configuration `
  -r win-x64 `
  --self-contained true `
  -p:PublishSingleFile=true `
  -p:EnableCompressionInSingleFile=true `
  -p:DebugType=None `
  -p:DebugSymbols=false `
  -o $publishDirectory

Write-Host "Windows x64 uygulaması hazır: $publishDirectory"
Write-Host "Kurulum için installer/AkilliBayatAdmin.iss dosyasını Inno Setup ile derleyin."
