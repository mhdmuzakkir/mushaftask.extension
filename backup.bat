@echo off
setlocal DisableDelayedExpansion
:: Called by install.bat and update.bat before any extension is written.
set "SNAPSHOT_TARGET=%~f1"
set "SNAPSHOT_MODE=%~2"
powershell.exe -NoLogo -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop';" ^
 "try {" ^
 "  $primary=if ($env:SNAPSHOT_MODE -eq 'palette') { 'symbolPalette' } else { 'mushaftask.extension' }; $sources=[ordered]@{$primary=$env:SNAPSHOT_TARGET; 'settings'=(Join-Path $env:USERPROFILE 'Documents\MushafTaskManager')};" ^
 "  if ($env:SNAPSHOT_MODE -eq 'update') {" ^
 "    foreach ($name in 'ornamentReplacer','symbolPalette') { $sources[$name]=Join-Path $env:APPDATA ('Adobe\CEP\extensions\'+$name) }" ^
 "  };" ^
 "  $root=Join-Path $env:USERPROFILE 'MushafTask-Backups';" ^
 "  $id=(Get-Date -Format 'yyyy-MM-dd_HH-mm-ss-fff')+'-'+[guid]::NewGuid().ToString('N').Substring(0,8);" ^
 "  $pending=Join-Path $root ($id+'.incomplete');" ^
 "  function Inventory($dir) {" ^
 "    foreach ($entry in Get-ChildItem -LiteralPath $dir -Force) {" ^
 "      if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw ('Cannot safely copy link: '+$entry.FullName) };" ^
 "      $entry; if ($entry.PSIsContainer) { Inventory $entry.FullName }" ^
 "    }" ^
 "  };" ^
 "  $hash=[Security.Cryptography.SHA256]::Create();" ^
 "  function Digest($path) {" ^
 "    $stream=[IO.File]::OpenRead($path); try { [BitConverter]::ToString($hash.ComputeHash($stream)) } finally { $stream.Dispose() }" ^
 "  };" ^
 "  foreach ($name in $sources.Keys) {" ^
 "    $path=$sources[$name]; if (!(Test-Path -LiteralPath $path)) { if ($name -eq $primary) { throw 'Extension folder unavailable' }; continue };" ^
 "    $src=Get-Item -LiteralPath $path -Force;" ^
 "    if (!$src.PSIsContainer -or ($src.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $pending.StartsWith($src.FullName.TrimEnd('\')+'\', [StringComparison]::OrdinalIgnoreCase)) { throw ('Unsafe source: '+$path) };" ^
 "    $prefix=$src.FullName.TrimEnd('\')+'\'; $dest=Join-Path $pending $name;" ^
 "    $items=@(Inventory $src.FullName); [void][IO.Directory]::CreateDirectory($dest);" ^
 "    foreach ($item in $items) {" ^
 "      $copy=Join-Path $dest $item.FullName.Substring($prefix.Length);" ^
 "      if ($item.PSIsContainer) { [void][IO.Directory]::CreateDirectory($copy) } else { [IO.File]::Copy($item.FullName,$copy,$false) }" ^
 "    };" ^
 "    $after=@(Inventory $src.FullName); if ($items.Count -ne $after.Count) { throw ('Files changed during backup: '+$name) };" ^
 "    foreach ($item in $after) {" ^
 "      $copy=Join-Path $dest $item.FullName.Substring($prefix.Length);" ^
 "      if ($item.PSIsContainer) { if (![IO.Directory]::Exists($copy)) { throw ('Missing directory: '+$copy) } }" ^
 "      elseif ((Digest $item.FullName) -ne (Digest $copy)) { throw ('Verification failed: '+$copy) }" ^
 "    }" ^
 "  };" ^
 "  $settings=Join-Path $pending 'settings\settings.json';" ^
 "  if (Test-Path -LiteralPath $settings) {" ^
 "    $config=Get-Content -LiteralPath $settings -Raw -Encoding UTF8 | ConvertFrom-Json; $tasks=$config.tasksFolder;" ^
 "    if (!$tasks -and $config.projectFolder) { $tasks=Join-Path (Split-Path $config.projectFolder -Parent) 'mushaftasks' };" ^
 "    if ($tasks) {" ^
 "      if (!(Test-Path -LiteralPath $tasks -PathType Container)) { throw 'Connect the project drive to back up Symbol Palette settings.' };" ^
 "      foreach ($rel in 'counting\symbolPalette_settings.json','layers\symbolPalette_layerButtons.json','layers\layerColors.json','symbolPalette_layerButtons.json','layerColors.json') {" ^
 "        $original=Join-Path $tasks $rel; if (!(Test-Path -LiteralPath $original)) { continue };" ^
 "        $copy=Join-Path $pending ('symbolPalette-settings\'+$rel); [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($copy));" ^
 "        [IO.File]::Copy($original,$copy,$false); if ((Digest $original) -ne (Digest $copy)) { throw ('Verification failed: '+$rel) }" ^
 "      }" ^
 "    }" ^
 "  };" ^
 "  $final=Join-Path $root $id; [IO.Directory]::Move($pending,$final); Write-Host ('Verified backup: '+$final); exit 0" ^
 "} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }"
exit /b %errorlevel%
