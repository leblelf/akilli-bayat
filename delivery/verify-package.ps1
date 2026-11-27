param([string]$PackageDirectory = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PackageDirectory).TrimEnd('\')
$manifestPath = Join-Path $root 'DOSYA_DOGRULAMA.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$expected = @{}
foreach ($entry in $manifest.files) {
  $target = [IO.Path]::GetFullPath((Join-Path $root $entry.path))
  if (-not $target.StartsWith($root + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Manifest contains an unsafe path.' }
  if (-not (Test-Path -LiteralPath $target -PathType Leaf)) { throw "Missing file: $($entry.path)" }
  if ((Get-Item -LiteralPath $target).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Links are not allowed in a delivery.' }
  if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $entry.sha256) { throw "Checksum mismatch: $($entry.path)" }
  $expected[$target] = $true
}
foreach ($file in Get-ChildItem -LiteralPath $root -Recurse -File) {
  if ($file.FullName -ne $manifestPath -and -not $expected.ContainsKey($file.FullName)) { throw "Unexpected file: $($file.FullName)" }
}
Write-Output "PASS package: $($manifest.files.Count) files match SHA-256. This detects file changes; it is not a digital publisher signature."
