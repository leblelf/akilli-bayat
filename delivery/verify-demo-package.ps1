param([Parameter(Mandatory=$true)][string]$DemoRoot,[Parameter(Mandatory=$true)][string]$WorkingDirectory,[Parameter(Mandatory=$true)][string]$EvidenceFile,[switch]$Standalone,[int]$ApiPort=4100,[int]$MongoPort=47117)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$DemoRoot = [IO.Path]::GetFullPath($DemoRoot)
$WorkingDirectory = [IO.Path]::GetFullPath($WorkingDirectory)
if (Test-Path -LiteralPath $WorkingDirectory) { throw 'Demo verification requires a fresh owned working directory.' }
if ($ApiPort -lt 1024 -or $MongoPort -lt 1024 -or $ApiPort -eq $MongoPort) { throw 'Invalid isolated verification ports.' }
if (Get-NetTCPConnection -LocalPort $ApiPort,$MongoPort -State Listen -ErrorAction SilentlyContinue) { throw 'Demo verification ports are occupied.' }
New-Item -ItemType Directory -Path $WorkingDirectory | Out-Null
@{purpose='disposable-final-acceptance'} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $WorkingDirectory 'acceptance-owner.json') -Encoding utf8NoBOM
$node = if ($Standalone) { Join-Path $DemoRoot 'runtime\node\node.exe' } else { (Get-Command node.exe -ErrorAction Stop).Source }
if (-not (Test-Path -LiteralPath $node -PathType Leaf)) { throw 'Expected Node.js runtime is missing from the package.' }
$previousHome = [Environment]::GetEnvironmentVariable('AKILLI_BAYAT_DEMO_HOME', 'Process')
$process = $null
try {
  $env:AKILLI_BAYAT_DEMO_HOME = Join-Path $WorkingDirectory '.runtime'
  $env:AKILLI_BAYAT_DEMO_PORT = $ApiPort
  $env:AKILLI_BAYAT_DEMO_MONGO_PORT = $MongoPort
  $process = Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $DemoRoot 'demo\run-demo.mjs') + '"') -WorkingDirectory $DemoRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $WorkingDirectory 'host.log') -RedirectStandardError (Join-Path $WorkingDirectory 'host-error.log')
  $ready = $false
  for ($attempt = 0; $attempt -lt 120; $attempt++) {
    if ($process.HasExited) { throw 'Packaged demo host exited before startup. Inspect the verification host logs.' }
    $listener = Get-NetTCPConnection -LocalPort $ApiPort -State Listen -ErrorAction SilentlyContinue
    if ($listener) {
      if ($listener.OwningProcess -ne $process.Id) { throw 'Unexpected owner of the demo API port.' }
      try { $health = Invoke-RestMethod -Uri ("http://127.0.0.1:{0}/api/v1/health" -f $ApiPort) -TimeoutSec 2; $ready = $health.data.demo -eq $true -and $health.data.instance -eq 'akilli-bayat-demo-v270' } catch { }
      if ($ready) { break }
    }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) { throw 'Packaged demo API did not become ready.' }
  & $node (Join-Path $script:RepositoryRoot 'verification\check-demo-package.mjs') $env:AKILLI_BAYAT_DEMO_HOME $ApiPort | Tee-Object -FilePath $EvidenceFile
  if ($LASTEXITCODE -ne 0) { throw 'Packaged demo API acceptance failed.' }
} finally {
  try {
    if ($process -and -not $process.HasExited) {
      $listener = Get-NetTCPConnection -LocalPort $ApiPort -State Listen -ErrorAction SilentlyContinue
      if ($listener -and $listener.OwningProcess -eq $process.Id) {
        & $node (Join-Path $DemoRoot 'demo\stop-demo.mjs')
        if ($LASTEXITCODE -ne 0 -or -not $process.WaitForExit(15000)) { throw 'Owned demo host could not shut down cleanly; inspect verification logs.' }
      } else { throw 'Demo startup did not expose its owned shutdown endpoint. Inspect the verification process before retrying.' }
    }
  } finally { [Environment]::SetEnvironmentVariable('AKILLI_BAYAT_DEMO_HOME', $previousHome, 'Process'); Remove-Item Env:AKILLI_BAYAT_DEMO_PORT -ErrorAction SilentlyContinue; Remove-Item Env:AKILLI_BAYAT_DEMO_MONGO_PORT -ErrorAction SilentlyContinue }
}
Write-Output ('PASS packaged demo: fresh seed, nine roles, first password changes, refresh, scopes, read-only denial and logout; owned host stopped. Runtime: ' + $(if($Standalone){'bundled'}else{'system'}))
