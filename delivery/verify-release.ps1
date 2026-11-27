param([string]$DotNet = 'dotnet', [string]$OutputDirectory)
. (Join-Path $PSScriptRoot 'Common.ps1')
if (-not $OutputDirectory) { $OutputDirectory = Join-Path $script:RepositoryRoot ('artifacts\verification-' + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
$OutputDirectory = [IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $OutputDirectory) { throw 'Use a new verification directory; previous evidence is preserved.' }
New-Item -ItemType Directory -Path $OutputDirectory | Out-Null
$DotNet = (Get-Command $DotNet -ErrorAction Stop).Source
$dotnetFolder = Split-Path -Parent $DotNet
$env:PATH = $dotnetFolder + ';' + $env:PATH
$env:DOTNET_ROOT = $dotnetFolder
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_GENERATE_ASPNET_CERTIFICATE = 'false'
$fingerprint = Get-DeliveryFingerprint
$results = [Collections.Generic.List[object]]::new()
function Run-Check([string]$Name, [string]$WorkingDirectory, [string]$Executable, [string[]]$Arguments) {
  Push-Location $WorkingDirectory
  try {
    $started = [DateTimeOffset]::UtcNow
    & $Executable @Arguments 2>&1 | Tee-Object -FilePath (Join-Path $OutputDirectory ($Name + '.log')) | Write-Host
    $code = $LASTEXITCODE
    $results.Add([ordered]@{ name=$Name; exitCode=$code; seconds=[Math]::Round(([DateTimeOffset]::UtcNow-$started).TotalSeconds,2); passed=($code -eq 0) })
    if ($code -ne 0) { throw "Release check failed: $Name ($code)" }
  } finally { Pop-Location }
}
$passed = $false
try {
  Assert-DeliverySourceSafety
  Assert-DeliverySourceCompleteness
  Run-Check 'source' $script:RepositoryRoot 'node' @('verification/check-source.mjs')
  Run-Check 'design-source' $script:RepositoryRoot 'node' @('verification/check-design.mjs')
  Run-Check 'dependencies' (Join-Path $script:RepositoryRoot 'backend') 'npm.cmd' @('audit','--json')
  Run-Check 'api-tests' (Join-Path $script:RepositoryRoot 'backend') 'node' @('--test','--test-concurrency=1')
  Run-Check 'desktop-integration' (Join-Path $script:RepositoryRoot 'backend') 'npm.cmd' @('run','test:desktop')
  Run-Check 'desktop-operations' (Join-Path $script:RepositoryRoot 'backend') 'node' @('src/scripts/verify-operations-desktop.js')
  Run-Check 'desktop-launcher' $script:RepositoryRoot $DotNet @('run','--project','verification/LauncherSmoke/LauncherSmoke.csproj','-c','Release')
  Run-Check 'desktop-design' $script:RepositoryRoot $DotNet @('run','--project','verification/DesignReview/DesignReview.csproj','-c','Release','--',(Join-Path $script:RepositoryRoot 'verification/design-review'))
  Run-Check 'nuget-audit' $script:RepositoryRoot $DotNet @('list','admin_desktop/AkilliBayatAdmin.csproj','package','--vulnerable','--include-transitive','--format','json')
  $audit = Get-Content -LiteralPath (Join-Path $OutputDirectory 'nuget-audit.log') -Raw | ConvertFrom-Json
  foreach ($project in $audit.projects) { foreach ($framework in $project.frameworks) {
    foreach ($package in @($framework.topLevelPackages) + @($framework.transitivePackages)) {
      if ($package.vulnerabilities) { throw 'NuGet security advisories must be resolved before delivery.' }
    }
  } }
  if ((Get-DeliveryFingerprint) -ne $fingerprint) { throw 'Source changed while verification was running; repeat against one fixed revision.' }
  $passed = $true
} finally {
  [ordered]@{ version=(Get-DeliveryVersion); verifiedAtUtc=[DateTimeOffset]::UtcNow.ToString('o'); sourceSha256=$fingerprint; passed=$passed; checks=$results.ToArray() } | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $OutputDirectory 'test-results.json') -Encoding UTF8
}
Write-Output "All automated delivery checks passed: $OutputDirectory"
