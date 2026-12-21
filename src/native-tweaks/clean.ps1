# MISERY extreme cleanup of the system drive. Permanent deletion, no backups.
# Inputs (prepended by the runner): $Mode (scan|clean|dry|uninstall), $Ids (category ids, file paths or an uninstall key), $Log,
# $UserHome / $Local / $Roaming (from the app, so a UAC prompt answered by another admin still targets the right profile).
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function Emit($o) { Add-Content -LiteralPath $Log -Value ($o | ConvertTo-Json -Compress -Depth 6) -Encoding UTF8 }

# Never follows junctions/symlinks, and never enters a protected folder, whatever the caller asked for.
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Text.RegularExpressions;
public static class Wiper {
  static readonly Regex Keep = new Regex(@"^(riot.*|valorant.*|vanguard.*|\.?claude.*|misery.*|\.git|\.ssh)$", RegexOptions.IgnoreCase);
  public static int Skipped;
  public static bool IsKept(string path) {
    foreach (var s in path.Split('\\', '/')) if (Keep.IsMatch(s)) return true;
    return false;
  }
  static bool Link(FileSystemInfo i) { return (i.Attributes & FileAttributes.ReparsePoint) != 0; }
  public static long Size(string path) {
    if (IsKept(path)) return 0;
    if (File.Exists(path)) { try { return new FileInfo(path).Length; } catch { return 0; } }
    long n = 0;
    try {
      var d = new DirectoryInfo(path);
      if (!d.Exists || Link(d)) return 0;
      foreach (var i in d.EnumerateFileSystemInfos()) {
        if (i is DirectoryInfo) n += Size(i.FullName);
        else if (!Keep.IsMatch(i.Name)) try { n += ((FileInfo)i).Length; } catch { }
      }
    } catch { }
    return n;
  }
  // True when something protected lives inside, down to `depth` levels.
  public static bool HasKept(string path, int depth) {
    if (IsKept(path)) return true;
    try {
      var d = new DirectoryInfo(path);
      if (!d.Exists || Link(d)) return false;
      foreach (var i in d.EnumerateFileSystemInfos()) {
        if (Keep.IsMatch(i.Name)) return true;
        if (depth > 0 && i is DirectoryInfo && !Link(i) && HasKept(i.FullName, depth - 1)) return true;
      }
      return false;
    } catch { return true; }
  }
  public static long Wipe(string path, bool self) {
    if (IsKept(path)) return 0;
    if (File.Exists(path)) return Del(new FileInfo(path));
    long n = 0;
    try {
      var d = new DirectoryInfo(path);
      if (!d.Exists) return 0;
      if (Link(d)) { if (self) d.Delete(false); return 0; }
      foreach (var i in d.GetFileSystemInfos()) {
        if (Keep.IsMatch(i.Name)) continue;
        if (i is DirectoryInfo) n += Wipe(i.FullName, true); else n += Del((FileInfo)i);
      }
      if (self && d.GetFileSystemInfos().Length == 0) { d.Attributes = FileAttributes.Directory; d.Delete(false); }
    } catch { Skipped++; }
    return n;
  }
  static long Del(FileInfo f) {
    try { long l = f.Length; if (!Link(f)) f.Attributes = FileAttributes.Normal; f.Delete(); return l; } catch { Skipped++; return 0; }
  }
}
'@

$Win = $env:SystemRoot
$Sys = $env:SystemDrive
$CacheNames = 'Cache', 'Code Cache', 'GPUCache', 'DawnCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'GrShaderCache', 'ShaderCache'

function Existing($paths) { @($paths | Where-Object { $_ -and (Test-Path -LiteralPath $_) }) }
function Dirs($path) { @(Get-ChildItem -LiteralPath $path -Directory -Force -ErrorAction SilentlyContinue | Where-Object { -not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) } | ForEach-Object { $_.FullName }) }
function Files($path, $filter) { @(Get-ChildItem -LiteralPath $path -Filter $filter -File -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) }

function BrowserPaths {
  foreach ($ud in Existing @("$Local\Google\Chrome\User Data", "$Local\Microsoft\Edge\User Data", "$Local\BraveSoftware\Brave-Browser\User Data", "$Local\Vivaldi\User Data", "$Local\imput\Helium\User Data", "$Roaming\Opera Software\Opera Stable", "$Roaming\Opera Software\Opera GX Stable")) {
    foreach ($p in @($ud) + (Dirs $ud)) { foreach ($c in $CacheNames) { "$p\$c" } }
  }
  foreach ($p in Dirs "$Local\Mozilla\Firefox\Profiles") { "$p\cache2" }
}
function AppPaths {
  foreach ($p in Dirs $Roaming) { foreach ($c in $CacheNames) { "$p\$c" } }
  "$Local\Spotify\Data"; "$Local\Spotify\Browser\Cache"; "$Local\Steam\htmlcache"
}

# Folders whose contents go, or single files.
function PathsOf($id) {
  switch ($id) {
    'temp' { Existing @("$Local\Temp", "$Win\Temp") }
    'wu' { Existing @("$Win\SoftwareDistribution\Download", "$Win\SoftwareDistribution\DeliveryOptimization") }
    'logs' {
      Existing (@("$Local\CrashDumps", "$Win\Minidump", "$Win\MEMORY.DMP", "$Win\LiveKernelReports", "$Win\Logs\CBS", "$Win\Logs\DISM",
        "$env:ProgramData\Microsoft\Windows\WER\ReportQueue", "$env:ProgramData\Microsoft\Windows\WER\ReportArchive", "$Local\Microsoft\Windows\WER"))
    }
    'browser' { Existing (BrowserPaths) }
    'apps' { Existing (AppPaths) }
    'thumbs' { @(Files "$Local\Microsoft\Windows\Explorer" 'thumbcache_*.db') + @(Files "$Local\Microsoft\Windows\Explorer" 'iconcache_*.db') }
    'shader' { Existing @("$Local\D3DSCache", "$Local\NVIDIA\DXCache", "$Local\NVIDIA\GLCache", "$Local\AMD\DxCache", "$Local\AMD\DxcCache") }
    'recycle' { Existing @("$Sys\`$Recycle.Bin") }
    'hiber' { Existing @("$Sys\hiberfil.sys") }
  }
}
function SizeOf($id) {
  if ($id -eq 'winsxs') { return $null }
  if ($id -eq 'hiber') { $f = Get-Item "$Sys\hiberfil.sys" -Force -ErrorAction SilentlyContinue; if ($f) { return [long]$f.Length }; return [long]0 }
  $n = [long]0; foreach ($p in PathsOf $id) { $n += [Wiper]::Size($p) }; return $n
}
$Cats = 'temp', 'wu', 'logs', 'browser', 'apps', 'thumbs', 'shader', 'recycle', 'hiber', 'winsxs'

function Free { [long](New-Object IO.DriveInfo $Sys).AvailableFreeSpace }
function Space { $d = New-Object IO.DriveInfo $Sys; Emit @{ type = 'space'; free = [long]$d.AvailableFreeSpace; total = [long]$d.TotalSize } }

function CleanCat($id) {
  switch ($id) {
    'hiber' { & powercfg.exe /hibernate off; if ($LASTEXITCODE -ne 0) { throw "powercfg $LASTEXITCODE" }; return }
    'recycle' { Clear-RecycleBin -DriveLetter $Sys.Substring(0, 1) -Force -ErrorAction SilentlyContinue; return }
    'winsxs' {
      & dism.exe /Online /Cleanup-Image /StartComponentCleanup /ResetBase /Quiet /NoRestart | Out-Null
      if ($LASTEXITCODE -notin 0, 3010) { throw "DISM $LASTEXITCODE" }
      return
    }
    'wu' {
      $was = @(Get-Service wuauserv, bits, dosvc -ErrorAction SilentlyContinue | Where-Object Status -eq 'Running')
      foreach ($s in $was) { try { Stop-Service $s.Name -Force -ErrorAction Stop } catch {} }
      try { foreach ($p in PathsOf $id) { [void][Wiper]::Wipe($p, $false) } }
      finally { foreach ($s in $was) { try { Start-Service $s.Name -ErrorAction Stop } catch {} } }
      return
    }
    default { foreach ($p in PathsOf $id) { [void][Wiper]::Wipe($p, $false) } }
  }
}

# ---------- personal files: only direct children of these folders can ever be listed or deleted ----------
$PersonalRoots = @('Downloads', 'Desktop', 'Documents', 'Videos', 'Pictures', 'Music' | ForEach-Object { "$UserHome\$_" } | Where-Object {
  $i = Get-Item -LiteralPath $_ -Force -ErrorAction SilentlyContinue
  $i -and $_.StartsWith($Sys, 'OrdinalIgnoreCase') -and -not ($i.Attributes -band [IO.FileAttributes]::ReparsePoint) })
function Personal($path) {
  $full = [IO.Path]::GetFullPath($path)
  if ($PersonalRoots -notcontains [IO.Path]::GetDirectoryName($full)) { throw 'Caminho fora das pastas pessoais' }
  if ([Wiper]::HasKept($full, 4)) { throw 'Item protegido' }
  return $full
}

# ---------- installed programs ----------
$Uninst = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall'
$AppKeep = 'riot|valorant|vanguard|claude|misery|^git\b|rust|github|node\.js|nvidia|\bamd\b|intel|realtek|driver|webview|microsoft edge|visual c\+\+|visual basic|visual studio|vs_|\.net|windows sdk|software development kit|powershell|openal|directx|xna|redistributable'
function SplitCmd($s) {
  $s = $s.Trim()
  if ($s -match '^"([^"]+)"\s*(.*)$') { return $matches[1], $matches[2] }
  if ($s -match '^(.+?\.exe)\s*(.*)$') { return $matches[1], $matches[2] }
  return $s, ''
}
function AppFolder($p) {
  $loc = [string]$p.InstallLocation
  if (-not $loc -and $p.UninstallString -and $p.UninstallString -notmatch 'msiexec|rundll32|Package Cache|setup\.exe') { try { $loc = Split-Path (SplitCmd $p.UninstallString)[0] -Parent } catch {} }
  return $loc.Trim('"', ' ').Replace('/', '\').TrimEnd('\')
}

try {
  switch ($Mode) {
    'scan' {
      Space
      foreach ($id in $Cats) { Emit @{ type = 'item'; item = @{ group = 'cat'; id = $id; bytes = (SizeOf $id) } } }
      $seen = @{}
      foreach ($k in $Uninst) {
        foreach ($sub in Get-ChildItem $k -ErrorAction SilentlyContinue) {
          $p = Get-ItemProperty -LiteralPath $sub.PSPath -ErrorAction SilentlyContinue
          if (-not $p.DisplayName -or -not $p.UninstallString -or $p.SystemComponent -eq 1 -or $p.ParentKeyName -or $seen[$p.DisplayName]) { continue }
          $seen[$p.DisplayName] = $true
          $dir = AppFolder $p
          if ($dir -match '^[A-Z]:' -and -not $dir.StartsWith($Sys, 'OrdinalIgnoreCase')) { continue }
          $locked = $p.DisplayName -match $AppKeep
          $bytes = $null
          if (-not $locked -and $dir -match '^[A-Z]:\\.+\\' -and (Test-Path -LiteralPath $dir)) { $bytes = [Wiper]::Size($dir) }
          if (-not $bytes -and $p.EstimatedSize) { $bytes = [long]$p.EstimatedSize * 1024 }
          Emit @{ type = 'item'; item = @{ group = 'app'; id = $sub.Name; name = ([string]$p.DisplayName).Trim(); bytes = $bytes; locked = [bool]$locked } }
        }
      }
      foreach ($r in $PersonalRoots) {
        foreach ($i in Get-ChildItem -LiteralPath $r -Force -ErrorAction SilentlyContinue) {
          if ($i.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
          $locked = [Wiper]::HasKept($i.FullName, 4)
          $bytes = [Wiper]::Size($i.FullName)
          if ($bytes -lt 20MB) { continue }
          Emit @{ type = 'item'; item = @{ group = 'file'; id = $i.FullName; name = $i.FullName.Substring($UserHome.Length + 1); bytes = $bytes; dir = [bool]$i.PSIsContainer; locked = [bool]$locked } }
        }
      }
    }
    { $_ -in 'clean', 'dry' } {
      foreach ($id in $Ids) {
        Emit @{ type = 'step'; id = $id; status = 'run' }
        try {
          $isCat = $Cats -contains $id
          if (-not $isCat) { $id = Personal $id }
          if ($Mode -eq 'dry') { Emit @{ type = 'step'; id = $id; status = 'ok'; bytes = [long]0 }; continue }
          [Wiper]::Skipped = 0
          $before = Free
          if ($isCat) { CleanCat $id; $freed = [math]::Max([long]0, (Free) - $before) }
          else { $freed = [Wiper]::Wipe($id, $true) }
          Emit @{ type = 'step'; id = $id; status = 'ok'; bytes = [long]$freed; skipped = [Wiper]::Skipped }
        } catch { Emit @{ type = 'step'; id = $id; status = 'fail'; msg = $_.Exception.Message } }
      }
      Space
    }
    'uninstall' {
      $key = "Registry::$($Ids[0])"
      if (-not ($Uninst | Where-Object { (Split-Path $Ids[0] -Parent) -eq $_.Replace('HKLM:', 'HKEY_LOCAL_MACHINE').Replace('HKCU:', 'HKEY_CURRENT_USER') })) { throw 'Programa inválido' }
      $p = Get-ItemProperty -LiteralPath $key
      if ($p.DisplayName -match $AppKeep) { throw 'Programa protegido' }
      $exe, $rest = SplitCmd $p.UninstallString
      if ($exe -match 'msiexec') { $rest = $rest -replace '/I\s*\{', '/X{' }
      if ($rest) { Start-Process -FilePath $exe -ArgumentList $rest } else { Start-Process -FilePath $exe }
    }
  }
} catch { Emit @{ type = 'error'; msg = $_.Exception.Message } }
Emit @{ type = 'done' }
