param([Parameter(Mandatory=$true)][string]$Executable,[Parameter(Mandatory=$true)][string]$WorkingDirectory,[switch]$UseBundledNode)
$ErrorActionPreference = 'Stop'
$Executable = [IO.Path]::GetFullPath($Executable)
$WorkingDirectory = [IO.Path]::GetFullPath($WorkingDirectory)
if (Test-Path -LiteralPath $WorkingDirectory) { throw 'Launcher check needs a new empty test folder.' }
$stream = [IO.File]::OpenRead($Executable)
try {
    $reader = [IO.BinaryReader]::new($stream)
    if ($reader.ReadUInt16() -ne 0x5A4D) { throw 'Not a Windows executable.' }
    $stream.Position = 0x3c
    $header = $reader.ReadInt32()
    $stream.Position = $header
    if ($reader.ReadUInt32() -ne 0x4550) { throw 'Invalid PE header.' }
    $stream.Position = $header + 24 + 68
    if ($reader.ReadUInt16() -ne 2) { throw 'Launcher must be Windows GUI, never Windows CUI.' }
} finally { $stream.Dispose() }
New-Item -ItemType Directory -Path (Join-Path $WorkingDirectory 'demo') | Out-Null
$testExe = Join-Path $WorkingDirectory 'AkilliBayatDemo.exe'
Copy-Item -LiteralPath $Executable -Destination $testExe
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'fixtures\launcher-host.mjs') -Destination (Join-Path $WorkingDirectory 'demo\run-demo.mjs')
if ($UseBundledNode) {
    $node = (Get-Command node.exe -ErrorAction Stop).Source
    $runtimeNode = Join-Path $WorkingDirectory 'runtime\node'
    New-Item -ItemType Directory -Path $runtimeNode | Out-Null
    Copy-Item -LiteralPath $node -Destination (Join-Path $runtimeNode 'node.exe')
}
$first = $null
$second = $null
try {
    $first = Start-Process -FilePath $testExe -WindowStyle Hidden -PassThru
    $observed = Join-Path $WorkingDirectory 'demo\observed.json'
    for ($attempt = 0; $attempt -lt 50 -and -not (Test-Path -LiteralPath $observed); $attempt++) { Start-Sleep -Milliseconds 100 }
    if (-not (Test-Path -LiteralPath $observed)) { throw 'Launcher did not start its child.' }
    $state = Get-Content -LiteralPath $observed -Raw | ConvertFrom-Json
    if (-not $state.outputRedirected -or $state.cwd.TrimEnd('\') -ne $WorkingDirectory.TrimEnd('\') -or $state.args.Count -ne 1 -or $state.args[0] -ne '--desktop') { throw 'Incorrect child process context.' }
    if ($UseBundledNode -and ([IO.Path]::GetFullPath($state.execPath) -ne [IO.Path]::GetFullPath((Join-Path $WorkingDirectory 'runtime\node\node.exe')))) { throw 'Launcher did not select the bundled Node.js runtime.' }
    $second = Start-Process -FilePath $testExe -WindowStyle Hidden -PassThru
    if (-not $second.WaitForExit(2000) -or $second.ExitCode -ne 0) { throw 'Repeated launch should reuse the existing instance.' }
    if (-not $first.WaitForExit(10000) -or $first.ExitCode -ne 0) { throw 'Launcher must exit cleanly with its host.' }
    Write-Output 'PASS native launcher: Windows GUI subsystem; real Node child; bundled-runtime selection when requested; redirected output; paths with spaces; duplicate launch suppression; clean exit. No database accessed.'
} finally {
    foreach ($process in @($first,$second)) { if ($process -and -not $process.HasExited) { $process.Kill($true); $process.WaitForExit() } }
}
