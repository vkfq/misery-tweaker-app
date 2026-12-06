# MISERY tweak library. Every apply returns a backup of the original state;
# restore takes that backup and puts Windows back exactly as it was.
$ErrorActionPreference = 'Stop'

# ---------- registry ----------
function Get-RegVal($path, $name) {
  if (-not (Test-Path -LiteralPath $path)) { return @{ exists = $false } }
  $k = Get-Item -LiteralPath $path
  if ($k.GetValueNames() -notcontains $name) { return @{ exists = $false } }
  $kind = $k.GetValueKind($name).ToString()
  $v = $k.GetValue($name, $null, 'DoNotExpandEnvironmentNames')
  if ($kind -eq 'Binary') { $v = [Convert]::ToBase64String([byte[]]$v) }
  return @{ exists = $true; kind = $kind; value = $v }
}

function Set-RegVal($path, $name, $kind, $value) {
  if (-not (Test-Path -LiteralPath $path)) { New-Item -Path $path -Force | Out-Null }
  switch ($kind) {
    'Binary' { if ($value -is [string]) { $value = [Convert]::FromBase64String($value) } }
    'DWord' { $value = [int]$value }
    'QWord' { $value = [long]$value }
  }
  New-ItemProperty -LiteralPath $path -Name $name -PropertyType $kind -Value $value -Force | Out-Null
}

function Restore-RegVal($path, $name, $orig) {
  if ($orig.exists) { Set-RegVal $path $name $orig.kind $orig.value }
  elseif (Test-Path -LiteralPath $path) { Remove-ItemProperty -LiteralPath $path -Name $name -ErrorAction SilentlyContinue }
}

$CurveX = 'AAAAAAAAAADAzAwAAAAAAICZGQAAAAAAQGYmAAAAAAAAMzMAAAAAAA=='
$CurveY = 'AAAAAAAAAAAAADgAAAAAAAAAcAAAAAAAAACoAAAAAAAAAOAAAAAAAA=='

$Reg = @{
  'mouse-accel'  = @(
    @('HKCU:\Control Panel\Mouse', 'MouseSpeed', 'String', '0'),
    @('HKCU:\Control Panel\Mouse', 'MouseThreshold1', 'String', '0'),
    @('HKCU:\Control Panel\Mouse', 'MouseThreshold2', 'String', '0'))
  'markc'        = @(
    @('HKCU:\Control Panel\Mouse', 'SmoothMouseXCurve', 'Binary', $CurveX),
    @('HKCU:\Control Panel\Mouse', 'SmoothMouseYCurve', 'Binary', $CurveY))
  'filter-keys'  = @(, @('HKCU:\Control Panel\Accessibility\Keyboard Response', 'Flags', 'String', '122'))
  'sticky-keys'  = @(, @('HKCU:\Control Panel\Accessibility\StickyKeys', 'Flags', 'String', '506'))
  'toggle-keys'  = @(, @('HKCU:\Control Panel\Accessibility\ToggleKeys', 'Flags', 'String', '58'))
  'key-repeat'   = @(
    @('HKCU:\Control Panel\Keyboard', 'KeyboardDelay', 'String', '0'),
    @('HKCU:\Control Panel\Keyboard', 'KeyboardSpeed', 'String', '31'))
  'priority-sep' = @(, @('HKLM:\SYSTEM\CurrentControlSet\Control\PriorityControl', 'Win32PrioritySeparation', 'DWord', 38))
  'hags'         = @(, @('HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers', 'HwSchMode', 'DWord', 2))
  'net-throttle' = @(
    @('HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile', 'NetworkThrottlingIndex', 'DWord', -1),
    @('HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile', 'SystemResponsiveness', 'DWord', 10),
    @('HKCU:\System\GameConfigStore', 'GameDVR_Enabled', 'DWord', 0),
    @('HKCU:\Software\Microsoft\GameBar', 'AllowAutoGameMode', 'DWord', 1),
    @('HKCU:\Software\Microsoft\GameBar', 'AutoGameModeEnabled', 'DWord', 1))
}

# Stock Windows values, used when a tweak was already on before MISERY (no backup exists).
$SP = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile'
$Defaults = @{
  'mouse-accel'  = @(
    @('HKCU:\Control Panel\Mouse', 'MouseSpeed', 'String', '1'),
    @('HKCU:\Control Panel\Mouse', 'MouseThreshold1', 'String', '6'),
    @('HKCU:\Control Panel\Mouse', 'MouseThreshold2', 'String', '10'))
  'markc'        = @(
    @('HKCU:\Control Panel\Mouse', 'SmoothMouseXCurve', 'Binary', 'AAAAAAAAAAAVbgAAAAAAAABAAQAAAAAAKdwDAAAAAAAAACgAAAAAAA=='),
    @('HKCU:\Control Panel\Mouse', 'SmoothMouseYCurve', 'Binary', 'AAAAAAAAAAC4XgEAAAAAAM1MBQAAAAAAzUwYAAAAAAAAADgCAAAAAA=='))
  'filter-keys'  = @(, @('HKCU:\Control Panel\Accessibility\Keyboard Response', 'Flags', 'String', '126'))
  'sticky-keys'  = @(, @('HKCU:\Control Panel\Accessibility\StickyKeys', 'Flags', 'String', '510'))
  'toggle-keys'  = @(, @('HKCU:\Control Panel\Accessibility\ToggleKeys', 'Flags', 'String', '62'))
  'key-repeat'   = @(
    @('HKCU:\Control Panel\Keyboard', 'KeyboardDelay', 'String', '1'),
    @('HKCU:\Control Panel\Keyboard', 'KeyboardSpeed', 'String', '31'))
  'priority-sep' = @(, @('HKLM:\SYSTEM\CurrentControlSet\Control\PriorityControl', 'Win32PrioritySeparation', 'DWord', 2))
  'hags'         = @(, @('HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers', 'HwSchMode', 'DWord', 1))
  'net-throttle' = @(
    @($SP, 'NetworkThrottlingIndex', 'DWord', 10),
    @($SP, 'SystemResponsiveness', 'DWord', 20),
    @('HKCU:\System\GameConfigStore', 'GameDVR_Enabled', 'DWord', 1))
}
$Balanced = '381b4222-f694-41f0-9685-ff5bb260df2e'

function Test-RegEntry($e) {
  $cur = Get-RegVal $e[0] $e[1]
  return $cur.exists -and ("$($cur.value)" -eq "$($e[3])")
}

# ---------- live apply (SystemParametersInfo) ----------
$SpiLoaded = $false
function Init-Spi {
  if ($script:SpiLoaded) { return }
  Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class MSpi {
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint p, int[] v, uint f);
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint p, IntPtr v, uint f);
  public static bool Simple(uint a, uint p) { return SystemParametersInfo(a, p, IntPtr.Zero, 3); }
  public static bool Mouse(int t1, int t2, int sp) { return SystemParametersInfo(4, 0, new int[] { t1, t2, sp }, 3); }
  public static bool Struct(uint a, uint[] fields) {
    int size = fields.Length * 4;
    IntPtr p = Marshal.AllocHGlobal(size);
    try {
      for (int i = 0; i < fields.Length; i++) Marshal.WriteInt32(p, i * 4, unchecked((int)fields[i]));
      return SystemParametersInfo(a, (uint)size, p, 3);
    } finally { Marshal.FreeHGlobal(p); }
  }
}
"@
  $script:SpiLoaded = $true
}

function N($v, $d) { if ($null -eq $v -or "$v" -eq '') { return $d } return [uint32]$v }

function Sync-Live($id) {
  Init-Spi
  switch ($id) {
    { $_ -in 'mouse-accel', 'markc' } {
      $p = Get-ItemProperty 'HKCU:\Control Panel\Mouse'
      [void][MSpi]::Mouse([int]$p.MouseThreshold1, [int]$p.MouseThreshold2, [int]$p.MouseSpeed)
    }
    'key-repeat' {
      $p = Get-ItemProperty 'HKCU:\Control Panel\Keyboard'
      [void][MSpi]::Simple(0x17, (N $p.KeyboardDelay 1))
      [void][MSpi]::Simple(0x0B, (N $p.KeyboardSpeed 31))
    }
    'sticky-keys' {
      $f = (Get-ItemProperty 'HKCU:\Control Panel\Accessibility\StickyKeys').Flags
      [void][MSpi]::Struct(0x3B, [uint32[]]@(8, (N $f 510)))
    }
    'toggle-keys' {
      $f = (Get-ItemProperty 'HKCU:\Control Panel\Accessibility\ToggleKeys').Flags
      [void][MSpi]::Struct(0x35, [uint32[]]@(8, (N $f 62)))
    }
    'filter-keys' {
      $p = Get-ItemProperty 'HKCU:\Control Panel\Accessibility\Keyboard Response'
      [void][MSpi]::Struct(0x33, [uint32[]]@(24, (N $p.Flags 126), (N $p.DelayBeforeAcceptance 1000),
          (N $p.AutoRepeatDelay 1000), (N $p.AutoRepeatRate 500), (N $p.BounceTime 0)))
    }
  }
}

# ---------- power ----------
$HighPerf = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'
$Ultimate = 'e9a42b02-d5df-448d-aa00-03f14749eb61'
$SubUsb = '2a737441-1930-4402-8d77-b2bebba308a3'
$UsbSuspend = '48e6b7a6-50f5-4782-a5d4-53bb8f07e226'
$GuidRx = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'

function Get-ActiveScheme { ([regex]::Match((powercfg /getactivescheme | Out-String), $GuidRx)).Value.ToLower() }
function Get-Schemes { [regex]::Matches((powercfg /list | Out-String), $GuidRx) | ForEach-Object { $_.Value.ToLower() } }

function Get-UsbSuspend($scheme) {
  # Last two hex values in the output are AC then DC (locale independent).
  $m = [regex]::Matches((powercfg /query $scheme $SubUsb $UsbSuspend | Out-String), '0x[0-9a-fA-F]{8}')
  if ($m.Count -lt 2) { throw 'USB selective suspend setting not found' }
  return @{ ac = [Convert]::ToInt32($m[$m.Count - 2].Value, 16); dc = [Convert]::ToInt32($m[$m.Count - 1].Value, 16) }
}

function Set-UsbSuspend($scheme, $ac, $dc) {
  powercfg /setacvalueindex $scheme $SubUsb $UsbSuspend $ac | Out-Null
  powercfg /setdcvalueindex $scheme $SubUsb $UsbSuspend $dc | Out-Null
  powercfg /setactive (Get-ActiveScheme) | Out-Null
}

# ---------- HID power management ("Allow the computer to turn off this device") ----------
function Get-HidPower($class) {
  $wmi = @(Get-CimInstance -Namespace root\wmi -ClassName MSPower_DeviceEnable)
  $hits = @{}
  foreach ($d in @(Get-PnpDevice -Class $class -PresentOnly -ErrorAction SilentlyContinue)) {
    $ids = @($d.InstanceId)
    $cur = $d.InstanceId
    for ($i = 0; $i -lt 2; $i++) {
      $cur = (Get-PnpDeviceProperty -InstanceId $cur -KeyName DEVPKEY_Device_Parent -ErrorAction SilentlyContinue).Data
      if (-not $cur) { break }
      $ids += $cur
    }
    foreach ($w in $wmi) {
      foreach ($id in $ids) {
        if ($w.InstanceName.StartsWith($id, [StringComparison]::OrdinalIgnoreCase)) { $hits[$w.InstanceName] = $w }
      }
    }
  }
  return @($hits.Values)
}

# ---------- scheduled tasks ----------
$Tasks = @(
  @('\Microsoft\Windows\Customer Experience Improvement Program\', 'Consolidator'),
  @('\Microsoft\Windows\Customer Experience Improvement Program\', 'UsbCeip'),
  @('\Microsoft\Windows\Application Experience\', 'Microsoft Compatibility Appraiser'),
  @('\Microsoft\Windows\Application Experience\', 'ProgramDataUpdater'),
  @('\Microsoft\Windows\Autochk\', 'Proxy'),
  @('\Microsoft\Windows\DiskDiagnostic\', 'Microsoft-Windows-DiskDiagnosticDataCollector'))

function Get-Tasks { foreach ($t in $Tasks) { Get-ScheduledTask -TaskPath $t[0] -TaskName $t[1] -ErrorAction SilentlyContinue } }

# ---------- dispatcher ----------
function Invoke-Tweak($id, $action, $backup) {
  if ($Reg.ContainsKey($id)) {
    $entries = $Reg[$id]
    switch ($action) {
      'status' { foreach ($e in $entries) { if (-not (Test-RegEntry $e)) { return $false } }; return $true }
      'apply' {
        $b = foreach ($e in $entries) { @{ path = $e[0]; name = $e[1]; orig = (Get-RegVal $e[0] $e[1]) } }
        foreach ($e in $entries) { Set-RegVal $e[0] $e[1] $e[2] $e[3] }
        Sync-Live $id
        return @($b)
      }
      'restore' { foreach ($x in @($backup)) { Restore-RegVal $x.path $x.name $x.orig }; Sync-Live $id; return $null }
      'default' { foreach ($e in $Defaults[$id]) { Set-RegVal $e[0] $e[1] $e[2] $e[3] }; Sync-Live $id; return $null }
    }
  }
  if ($action -eq 'default') {
    switch ($id) {
      'power-plan' { powercfg /setactive $Balanced | Out-Null }
      'usb-suspend' { Set-UsbSuspend (Get-ActiveScheme) 1 1 }
      'hid-mouse' { foreach ($w in (Get-HidPower 'Mouse')) { Set-CimInstance -InputObject $w -Property @{ Enable = $true } } }
      'hid-kbd' { foreach ($w in (Get-HidPower 'Keyboard')) { Set-CimInstance -InputObject $w -Property @{ Enable = $true } } }
      'telemetry' { foreach ($x in @(Get-Tasks)) { Enable-ScheduledTask -TaskPath $x.TaskPath -TaskName $x.TaskName | Out-Null } }
      default { throw "No default for '$id'" }
    }
    return $null
  }
  switch ($id) {
    'power-plan' {
      switch ($action) {
        'status' { $a = Get-ActiveScheme; return ($a -eq $HighPerf -or $a -eq $Ultimate -or ($backup -and $a -eq $backup.target)) }
        'apply' {
          $orig = Get-ActiveScheme
          $created = $null
          $target = $HighPerf
          if ((Get-Schemes) -notcontains $HighPerf) {
            $target = ([regex]::Match((powercfg /duplicatescheme $Ultimate | Out-String), $GuidRx)).Value.ToLower()
            if (-not $target) { throw 'Could not create Ultimate Performance plan' }
            $created = $target
          }
          powercfg /setactive $target | Out-Null
          return @{ original = $orig; target = $target; created = $created }
        }
        'restore' {
          powercfg /setactive $backup.original | Out-Null
          if ($backup.created) { powercfg /delete $backup.created | Out-Null }
          return $null
        }
      }
    }
    'usb-suspend' {
      switch ($action) {
        'status' { $s = Get-UsbSuspend (Get-ActiveScheme); return ($s.ac -eq 0 -and $s.dc -eq 0) }
        'apply' {
          $scheme = Get-ActiveScheme
          $s = Get-UsbSuspend $scheme
          Set-UsbSuspend $scheme 0 0
          return @{ scheme = $scheme; ac = $s.ac; dc = $s.dc }
        }
        'restore' { Set-UsbSuspend $backup.scheme $backup.ac $backup.dc; return $null }
      }
    }
    { $_ -in 'hid-mouse', 'hid-kbd' } {
      $class = if ($id -eq 'hid-mouse') { 'Mouse' } else { 'Keyboard' }
      switch ($action) {
        'status' {
          $d = Get-HidPower $class
          if ($d.Count -eq 0) { return $false }
          foreach ($w in $d) { if ($w.Enable) { return $false } }
          return $true
        }
        'apply' {
          $d = Get-HidPower $class
          if ($d.Count -eq 0) { throw "No $class device exposes power management" }
          $b = foreach ($w in $d) { @{ name = $w.InstanceName; enable = [bool]$w.Enable } }
          foreach ($w in $d) { Set-CimInstance -InputObject $w -Property @{ Enable = $false } }
          return @($b)
        }
        'restore' {
          $all = @(Get-CimInstance -Namespace root\wmi -ClassName MSPower_DeviceEnable)
          foreach ($x in @($backup)) {
            $w = $all | Where-Object { $_.InstanceName -eq $x.name } | Select-Object -First 1
            if ($w) { Set-CimInstance -InputObject $w -Property @{ Enable = [bool]$x.enable } }
          }
          return $null
        }
      }
    }
    'telemetry' {
      switch ($action) {
        'status' {
          $t = @(Get-Tasks)
          if ($t.Count -eq 0) { return $false }
          foreach ($x in $t) { if ($x.State -ne 'Disabled') { return $false } }
          return $true
        }
        'apply' {
          $b = foreach ($x in @(Get-Tasks)) { @{ path = $x.TaskPath; name = $x.TaskName; enabled = ($x.State -ne 'Disabled') } }
          foreach ($x in @(Get-Tasks)) { Disable-ScheduledTask -TaskPath $x.TaskPath -TaskName $x.TaskName | Out-Null }
          return @($b)
        }
        'restore' {
          foreach ($x in @($backup)) { if ($x.enabled) { Enable-ScheduledTask -TaskPath $x.path -TaskName $x.name | Out-Null } }
          return $null
        }
      }
    }
  }
  throw "Unknown tweak '$id'"
}

# ---------- entry ----------
# Expects $JobsFile (JSON: [{id, action, backup}]) and $OutFile set by the caller.
$jobs = ConvertFrom-Json (Get-Content -LiteralPath $JobsFile -Raw -Encoding UTF8)
$res = @{}
foreach ($j in $jobs) {
  $key = [string]$j.id
  try { $res[$key] = @{ ok = $true; data = (Invoke-Tweak $key ([string]$j.action) $j.backup) } }
  catch { $res[$key] = @{ ok = $false; error = $_.Exception.Message } }
}
[IO.File]::WriteAllText($OutFile, ($res | ConvertTo-Json -Depth 8 -Compress), (New-Object Text.UTF8Encoding $false))
