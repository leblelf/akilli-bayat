param([Parameter(Mandatory=$true)][string]$DemoRoot,[Parameter(Mandatory=$true)][string]$WorkingDirectory,[Parameter(Mandatory=$true)][string]$EvidenceFile)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$DemoRoot = [IO.Path]::GetFullPath($DemoRoot)
$WorkingDirectory = [IO.Path]::GetFullPath($WorkingDirectory)
if (Test-Path -LiteralPath $WorkingDirectory) { throw 'Demo verification requires a fresh owned working directory.' }
if (Get-NetTCPConnection -LocalPort 4100,47117 -State Listen -ErrorAction SilentlyContinue) { throw 'Demo ports are occupied. Existing services were not stopped; close the demo before packaging.' }
New-Item -ItemType Directory -Path $WorkingDirectory | Out-Null
@{purpose='disposable-final-acceptance'} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $WorkingDirectory 'acceptance-owner.json') -Encoding utf8NoBOM
$node = (Get-Command node.exe -ErrorAction Stop).Source
$previousHome = [Environment]::GetEnvironmentVariable('AKILLI_BAYAT_DEMO_HOME', 'Process')
$process = $null
try {
  $env:AKILLI_BAYAT_DEMO_HOME = Join-Path $WorkingDirectory '.runtime'
  $process = Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $DemoRoot 'demo\run-demo.mjs') + '"') -WorkingDirectory $DemoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $WorkingDirectory 'host.log') -RedirectStandardError (Join-Path $WorkingDirectory 'host-error.log')
  $ready = $false
  for ($attempt = 0; $attempt -lt 120; $attempt++) {
    if ($process.HasExited) { throw 'Packaged demo host exited before startup. Inspect the verification host logs.' }
    $listener = Get-NetTCPConnection -LocalPort 4100 -State Listen -ErrorAction SilentlyContinue
    if ($listener) {
      if ($listener.OwningProcess -ne $process.Id) { throw 'Unexpected owner of the demo API port.' }
      try { $health = Invoke-RestMethod -Uri 'http://127.0.0.1:4100/api/v1/health' -TimeoutSec 2; $ready = $health.data.demo -eq $true -and $health.data.instance -eq 'akilli-bayat-demo-v270' } catch { }
      if ($ready) { break }
    }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) { throw 'Packaged demo API did not become ready.' }
  & $node (Join-Path $script:RepositoryRoot 'verification\check-demo-package.mjs') $env:AKILLI_BAYAT_DEMO_HOME | Tee-Object -FilePath $EvidenceFile
  if ($LASTEXITCODE -ne 0) { throw 'Packaged demo API acceptance failed.' }
} finally {
  try {
    if ($process -and -not $process.HasExited) {
      $listener = Get-NetTCPConnection -LocalPort 4100 -State Listen -ErrorAction SilentlyContinue
      if ($listener -and $listener.OwningProcess -eq $process.Id) {
        & $node (Join-Path $DemoRoot 'demo\stop-demo.mjs')
        if ($LASTEXITCODE -ne 0 -or -not $process.WaitForExit(15000)) { throw 'Owned demo host could not shut down cleanly; inspect verification logs.' }
      } else { throw 'Demo startup did not expose its owned shutdown endpoint. Inspect the verification process before retrying.' }
    }
  } finally { [Environment]::SetEnvironmentVariable('AKILLI_BAYAT_DEMO_HOME', $previousHome, 'Process') }
}
Write-Output 'PASS packaged demo: fresh seed, nine roles, first password changes, refresh, scopes, read-only denial and logout; owned host stopped.'
