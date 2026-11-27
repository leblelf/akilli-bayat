$ErrorActionPreference = 'Stop'
$script:RepositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))

function Get-DeliverySourceFiles {
  $folders = @('admin_desktop','backend','mobile_app','mobile_presentation_launcher','verification','delivery','docs','.github','demo')
  $extensions = @('.cs','.csproj','.xaml','.js','.mjs','.cjs','.json','.html','.css','.svg','.png','.jpg','.jpeg','.ico','.webmanifest','.ps1','.iss','.md','.txt','.yml','.yaml','.cmd','.vbs')
  $files = foreach ($folder in $folders) {
    Get-ChildItem -LiteralPath (Join-Path $script:RepositoryRoot $folder) -Recurse -File | Where-Object {
      $relative = $_.FullName.Substring($script:RepositoryRoot.Length + 1).Replace('\','/')
      $relative -notmatch '/(node_modules|bin|obj|publish|output|updates|design-review|private-storage[^/]*|coverage|\.git|\.runtime[^/]*)/' -and
      $_.Name -notlike 'update-result*' -and
      $_.Name -notin @('install-local-update.ps1','update-installed.ps1','local-update-data.js','upgrade-saved-session.js') -and
      ($extensions -contains $_.Extension.ToLowerInvariant() -or $_.Name -eq 'LICENSE' -or $relative -eq 'backend/.env.example') -and
      $_.Name -notmatch '(?i)(^\.env(?!\.example$)|^client-settings.*\.json$|^session-.*\.(json|bin|dat|dpapi)$|^credentials.*\.(json|txt)$|demo-accounts|private-config|service.?account.*\.json$|^module-records.*\.json$)' -and
      ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0
    }
  }
  $files += Get-ChildItem -LiteralPath $script:RepositoryRoot -File | Where-Object { $_.Name -in @('README.md','PROJECT_STATUS.md','config.example','.env.example','MIMARI_VE_URUN_AYRIMI.md','ILK_YONETICI_KURULUMU.txt','.gitignore') }
  return @($files | Sort-Object FullName -Unique)
}

function Get-DeliveryFingerprint {
  $records = Get-DeliverySourceFiles | Where-Object { $_.Extension -in @('.cs','.csproj','.xaml','.js','.mjs','.json','.html','.css','.ps1','.iss','.cmd') -and $_.FullName -notlike '*\docs\*' } | ForEach-Object {
    $_.FullName.Substring($script:RepositoryRoot.Length + 1).Replace('\','/') + ':' + (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash
  }
  $hasher = [Security.Cryptography.SHA256]::Create()
  try { return ([BitConverter]::ToString($hasher.ComputeHash([Text.Encoding]::UTF8.GetBytes(($records -join "`n"))))).Replace('-','').ToLowerInvariant() }
  finally { $hasher.Dispose() }
}

function Get-DeliveryVersion {
  [xml]$project = Get-Content -LiteralPath (Join-Path $script:RepositoryRoot 'admin_desktop\AkilliBayatAdmin.csproj')
  return ($project.Project.PropertyGroup.Version | Where-Object { $_ } | Select-Object -First 1)
}

function Assert-DeliverySourceSafety {
  foreach ($file in Get-DeliverySourceFiles) {
    $ancestor = $file.Directory
    while ($ancestor -and $ancestor.FullName.StartsWith($script:RepositoryRoot, [StringComparison]::OrdinalIgnoreCase)) {
      if ($ancestor.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Source package cannot traverse a directory link.' }
      if ($ancestor.FullName -eq $script:RepositoryRoot) { break }
      $ancestor = $ancestor.Parent
    }
    if ($file.Extension -in @('.cs','.js','.mjs','.json','.ps1','.md','.txt','.yml','.yaml') -or $file.Name -eq '.env.example') {
      $text = [IO.File]::ReadAllText($file.FullName)
      if ($text -match '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[A-Z0-9]{16}') {
        throw ('Potential secret requires review in: ' + $file.FullName.Substring($script:RepositoryRoot.Length + 1))
      }
    }
  }
}

function Assert-DeliverySourceCompleteness {
  $selected = @{}
  $files = Get-DeliverySourceFiles
  foreach ($file in $files) { $selected[$file.FullName] = $true }
  foreach ($file in $files | Where-Object { $_.Extension -in @('.js','.mjs','.cjs') }) {
    $source = [IO.File]::ReadAllText($file.FullName)
    $imports = [regex]::Matches($source, '(?:from\s*|import\s*\(\s*|import\s*)[''"](\.{1,2}/[^''"]+)[''"]')
    foreach ($import in $imports) {
      $relative = $import.Groups[1].Value
      if ($relative -match '(^|/)node_modules/') { continue }
      $target = [IO.Path]::GetFullPath((Join-Path $file.DirectoryName $relative))
      if (-not $target.StartsWith($script:RepositoryRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'A packaged source import escapes the repository.' }
      if (-not $selected.ContainsKey($target)) {
        throw ('Missing packaged source dependency: ' + $relative + ' imported by ' + $file.FullName.Substring($script:RepositoryRoot.Length + 1))
      }
    }
  }
  Write-Output 'PASS source package: relative JavaScript dependencies are included.'
}
