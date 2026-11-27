param(
  [string]$Configuration = "Release",
  [string]$OutputDirectory,
  [string]$DotNet = "dotnet"
)
$ErrorActionPreference = "Stop"
$projectDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectFile = Join-Path $projectDirectory "AkilliBayatAdmin.csproj"
[xml]$project = Get-Content -LiteralPath $projectFile
$version = $project.Project.PropertyGroup.Version | Where-Object { $_ } | Select-Object -First 1
if (-not $OutputDirectory) {
  $OutputDirectory = Join-Path (Split-Path -Parent $projectDirectory) ("artifacts\\windows-" + $version + "-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
}
$publishDirectory = [IO.Path]::GetFullPath($OutputDirectory)
if ((Test-Path -LiteralPath $publishDirectory) -and (Get-ChildItem -LiteralPath $publishDirectory -Force | Select-Object -First 1)) {
  throw "Publish requires a new empty directory. Existing files are preserved: $publishDirectory"
}
$sdk = & $DotNet --version
if ($LASTEXITCODE -ne 0 -or $sdk -notmatch '^10\.') { throw ".NET 10 SDK is required." }
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_GENERATE_ASPNET_CERTIFICATE = 'false'
& $DotNet publish $projectFile -c $Configuration -r win-x64 --self-contained true -p:PublishSingleFile=true -p:EnableCompressionInSingleFile=true -p:DebugType=None -p:DebugSymbols=false -o $publishDirectory
if ($LASTEXITCODE -ne 0) { throw "Windows publish failed." }
if (-not (Test-Path -LiteralPath (Join-Path $publishDirectory 'AkilliBayatAdmin.exe'))) { throw "Published executable is missing." }
Write-Output "Windows x64 package ready: $publishDirectory"
Write-Output "Use delivery/build-delivery.ps1 to create the installer and handoff archive."
