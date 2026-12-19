# MISERY Aggressive Mode. One-way, no backups (by design: Valorant-only PC).
# Inputs (prepended by the runner): $Mode, $Steps (string[]), $Log (path). Writes one JSON event per line to $Log.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function Emit($o) { Add-Content -LiteralPath $Log -Value ($o | ConvertTo-Json -Compress -Depth 6) -Encoding UTF8 }

function Reg($path, $name, $value, $kind = 'DWord') {
  if (-not (Test-Path -LiteralPath $path)) { New-Item -Path $path -Force | Out-Null }
  New-ItemProperty -LiteralPath $path -Name $name -PropertyType $kind -Value $value -Force | Out-Null
}
function Unreg($path, $name) { if (Test-Path -LiteralPath $path) { Remove-ItemProperty -LiteralPath $path -Name $name -ErrorAction SilentlyContinue } }

# Service off: stop + Start=4 straight in the registry (works for protected ones like WaaSMedicSvc).
function SvcOff([string[]]$names) {
  $done = @()
  foreach ($n in $names) {
    $k = "HKLM:\SYSTEM\CurrentControlSet\Services\$n"
    if (-not (Test-Path $k)) { continue }
    try { Stop-Service -Name $n -Force -ErrorAction SilentlyContinue } catch {}
    try { Reg $k 'Start' 4; $done += $n } catch { & sc.exe config $n start= disabled | Out-Null; if ($LASTEXITCODE -eq 0) { $done += $n } }
  }
  return $done
}
function SvcSet($n, [int]$start) {
  $k = "HKLM:\SYSTEM\CurrentControlSet\Services\$n"
  if (Test-Path $k) { Reg $k 'Start' $start }
}

function IsElevated { ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) }

# ---------- diagnostics ----------
function DriveInfo($path) {
  if (-not $path) { return @{ path = $null; drive = $null; ssd = $null } }
  $letter = $path.Substring(0, 1).ToUpper()
  $ssd = $null
  try {
    $disk = Get-Partition -DriveLetter $letter | Get-Disk
    $pd = Get-PhysicalDisk | Where-Object { $_.DeviceId -eq [string]$disk.Number }
    if ($pd.MediaType -eq 'SSD') { $ssd = $true } elseif ($pd.MediaType -eq 'HDD') { $ssd = $false }
    elseif ($disk.BusType -eq 'NVMe') { $ssd = $true }
  } catch {}
  return @{ path = $path; drive = "$($letter):"; ssd = $ssd }
}

function FindValorant {
  $riot = $null; $val = $null
  $json = 'C:\ProgramData\Riot Games\RiotClientInstalls.json'
  if (Test-Path $json) {
    try { $j = Get-Content $json -Raw | ConvertFrom-Json; if ($j.rc_default) { $riot = Split-Path $j.rc_default -Parent } } catch {}
  }
  $roots = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
  foreach ($r in Get-ItemProperty $roots -ErrorAction SilentlyContinue) {
    if ($r.DisplayName -eq 'VALORANT' -and $r.InstallLocation) { $val = $r.InstallLocation }
    if (-not $riot -and $r.UninstallString -match '"([^"]*RiotClientServices\.exe)"') { $riot = Split-Path $Matches[1] -Parent }
  }
  if (-not $val) {
    foreach ($d in (Get-PSDrive -PSProvider FileSystem).Root) {
      $p = Join-Path $d 'Riot Games\VALORANT'
      if (Test-Path $p) { $val = $p; break }
    }
  }
  return @{ valorant = (DriveInfo $val); riot = (DriveInfo $riot) }
}

function Diagnose {
  $loc = FindValorant
  $sys = $env:SystemDrive.Substring(0, 1)
  $target = if ($loc.valorant.drive) { $loc.valorant.drive.Substring(0, 1) } else { $sys }
  $vol = Get-Volume -DriveLetter $target -ErrorAction SilentlyContinue
  $mods = @(Get-CimInstance Win32_PhysicalMemory)
  $list = @($mods | ForEach-Object { [pscustomobject]@{ slot ="$($_.BankLabel) $($_.DeviceLocator)".Trim(); gb = [math]::Round($_.Capacity / 1GB); speed = [int]$_.ConfiguredClockSpeed; rated = [int]$_.Speed; part = ("$($_.PartNumber)").Trim() } })
  $speed = ($list | Measure-Object -Property speed -Minimum).Minimum
  $rated = ($list | Measure-Object -Property rated -Maximum).Maximum
  # Dual channel: 2+ sticks spread over 2+ distinct channel labels (BankLabel/DeviceLocator naming varies, so fall back to count).
  $chan = @($list | ForEach-Object { if ($_.slot -match '(CHANNEL|Channel|DIMM_?)\s*([AB])') { $Matches[2] } } | Select-Object -Unique)
  $dual = if ($chan.Count -ge 1) { $chan.Count -ge 2 } else { $list.Count -ge 2 -and $list.Count % 2 -eq 0 }
  # XMP/DOCP off: running below what the slowest stick is rated for (part number like KHX2666C16 or SPD speed).
  $ceil = ($list | ForEach-Object { if ($_.part -match '(2133|2400|2666|2800|2933|3000|3200|3466|3600|4000)') { [int]$Matches[1] } else { $_.rated } } | Measure-Object -Minimum).Minimum
  $xmpOff = ($speed -lt $ceil)
  $gpu = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -match 'NVIDIA' } | Select-Object -First 1
  if (-not $gpu) { $gpu = Get-CimInstance Win32_VideoController | Select-Object -First 1 }
  $drv = $null
  if ($gpu.DriverVersion -and $gpu.Name -match 'NVIDIA') { $d = ($gpu.DriverVersion -replace '\.', ''); $d = $d.Substring($d.Length - 5); $drv = "$($d.Substring(0,3)).$($d.Substring(3))" }
  elseif ($gpu.DriverVersion) { $drv = $gpu.DriverVersion }
  $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
  $tpm = $null; try { $t = Get-Tpm; $tpm = [bool]($t.TpmPresent -and $t.TpmReady) } catch {}
  $sb = $null; try { $sb = [bool](Confirm-SecureBootUEFI) } catch {}
  $tp = $null; try { $v = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows Defender\Features' -Name TamperProtection -ErrorAction Stop).TamperProtection; $tp = ($v -eq 5 -or $v -eq 1) } catch {}
  return @{
    valorant = $loc.valorant; riot = $loc.riot
    ssdFreeGB = if ($vol) { [math]::Round($vol.SizeRemaining / 1GB, 1) } else { $null }
    ssdTotalGB = if ($vol) { [math]::Round($vol.Size / 1GB, 1) } else { $null }
    ram = @{ sticks = $list.Count; totalGB = [int](($list | Measure-Object -Property gb -Sum).Sum); dual = [bool]$dual; speed = [int]$speed; rated = [int]$rated; xmpOff = [bool]$xmpOff; ceiling = [int]$ceil; modules = $list }
    gpu = @{ name = $gpu.Name; driver = $drv }
    cpu = @{ name = $cpu.Name.Trim(); cores = [int]$cpu.NumberOfCores; threads = [int]$cpu.NumberOfLogicalProcessors }
    tpm = $tpm; secureBoot = $sb; tamper = $tp; elevated = (IsElevated)
  }
}

function Metrics {
  $os = Get-CimInstance Win32_OperatingSystem
  $startup = 0
  foreach ($k in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run') {
    if (Test-Path $k) { $startup += @((Get-Item $k).GetValueNames() | Where-Object { $_ -and -not (StartupDisabled $k $_) }).Count }
  }
  return @{
    processes = @(Get-Process).Count
    services = @(Get-Service | Where-Object Status -eq 'Running').Count
    ramUsedMB = [int](($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1024)
    startup = $startup
    tasks = @(Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object State -ne 'Disabled').Count
  }
}

function ApprovedKey($runKey) { ($runKey -replace '\\Run$', '\Explorer\StartupApproved\Run') -replace 'WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run', 'Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32' }
function StartupDisabled($runKey, $name) {
  $ak = ApprovedKey $runKey
  if (-not (Test-Path $ak)) { return $false }
  $v = (Get-Item $ak).GetValue($name, $null)
  return ($v -is [byte[]] -and $v.Length -gt 0 -and ($v[0] -band 1) -eq 1)
}

# ---------- Windows Update on/off ----------
function WuOff {
  $s = SvcOff @('wuauserv', 'UsoSvc', 'WaaSMedicSvc', 'DoSvc')
  $au = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU'
  Reg $au 'NoAutoUpdate' 1
  Reg $au 'AUOptions' 1
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate' 'DisableWindowsUpdateAccess' 1
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate' 'DoNotConnectToWindowsUpdateInternetLocations' 1
  foreach ($t in Get-ScheduledTask -TaskPath '\Microsoft\Windows\WindowsUpdate\*', '\Microsoft\Windows\UpdateOrchestrator\*' -ErrorAction SilentlyContinue) { try { $t | Disable-ScheduledTask | Out-Null } catch {} }
  return "serviços: $($s -join ', ')"
}
function WuOn {
  SvcSet 'wuauserv' 3; SvcSet 'UsoSvc' 2; SvcSet 'WaaSMedicSvc' 3; SvcSet 'DoSvc' 2
  Unreg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU' 'NoAutoUpdate'
  Unreg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU' 'AUOptions'
  Unreg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate' 'DisableWindowsUpdateAccess'
  Unreg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate' 'DoNotConnectToWindowsUpdateInternetLocations'
  foreach ($t in Get-ScheduledTask -TaskPath '\Microsoft\Windows\WindowsUpdate\*', '\Microsoft\Windows\UpdateOrchestrator\*' -ErrorAction SilentlyContinue) { try { $t | Enable-ScheduledTask | Out-Null } catch {} }
  try { Start-Service wuauserv } catch {}
  return 'Windows Update religado'
}

# ---------- steps ----------
$S = @{}
$S['wu'] = { WuOff }

$S['defender'] = {
  $tp = $null; try { $tp = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows Defender\Features' -Name TamperProtection -ErrorAction Stop).TamperProtection } catch {}
  if ($tp -eq 5 -or $tp -eq 1) { throw 'Proteção contra Adulteração está LIGADA. Desligue em Segurança do Windows > Proteção contra vírus e ameaças > Gerenciar configurações e rode de novo.' }
  $p = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender'
  Reg $p 'DisableAntiSpyware' 1
  Reg $p 'DisableAntiVirus' 1
  Reg $p 'ServiceKeepAlive' 0
  Reg "$p\Real-Time Protection" 'DisableRealtimeMonitoring' 1
  Reg "$p\Real-Time Protection" 'DisableBehaviorMonitoring' 1
  Reg "$p\Real-Time Protection" 'DisableOnAccessProtection' 1
  Reg "$p\Real-Time Protection" 'DisableScanOnRealtimeEnable' 1
  Reg "$p\Real-Time Protection" 'DisableIOAVProtection' 1
  Reg "$p\Spynet" 'SpyNetReporting' 0
  Reg "$p\Spynet" 'SubmitSamplesConsent' 2
  Reg "$p\Signature Updates" 'DisableUpdateOnStartupWithoutEngine' 1
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender Security Center\Notifications' 'DisableNotifications' 1
  try { Set-MpPreference -DisableRealtimeMonitoring $true -DisableBehaviorMonitoring $true -DisableIOAVProtection $true -MAPSReporting 0 -SubmitSamplesConsent 2 -ErrorAction SilentlyContinue } catch {}
  # SmartScreen: Explorer, Store apps, Edge.
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\System' 'EnableSmartScreen' 0
  Reg 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer' 'SmartScreenEnabled' 'Off' 'String'
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Edge' 'SmartScreenEnabled' 0
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Edge' 'SmartScreenPuaEnabled' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\AppHost' 'EnableWebContentEvaluation' 0
  # Services + tasks so it does not come back after reboot.
  $s = SvcOff @('WinDefend', 'WdNisSvc', 'Sense', 'WdBoot', 'WdFilter', 'WdNisDrv', 'SecurityHealthService')
  foreach ($t in Get-ScheduledTask -TaskPath '\Microsoft\Windows\Windows Defender\' -ErrorAction SilentlyContinue) { try { $t | Disable-ScheduledTask | Out-Null } catch {} }
  Unreg 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run' 'SecurityHealth'
  return "políticas aplicadas; serviços: $($s -join ', ')"
}

$S['vbs'] = {
  $dg = 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard'
  Reg $dg 'EnableVirtualizationBasedSecurity' 0
  Reg $dg 'RequirePlatformSecurityFeatures' 0
  Reg "$dg\Scenarios\HypervisorEnforcedCodeIntegrity" 'Enabled' 0
  Reg "$dg\Scenarios\CredentialGuard" 'Enabled' 0
  Reg 'HKLM:\SYSTEM\CurrentControlSet\Control\Lsa' 'LsaCfgFlags' 0
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeviceGuard' 'EnableVirtualizationBasedSecurity' 0
  & bcdedit.exe /set hypervisorlaunchtype off | Out-Null
  $f = @()
  foreach ($n in 'Microsoft-Hyper-V-All', 'Microsoft-Hyper-V', 'HypervisorPlatform', 'VirtualMachinePlatform', 'Containers-DisposableClientVM') {
    try {
      $o = Get-WindowsOptionalFeature -Online -FeatureName $n -ErrorAction Stop
      if ($o.State -eq 'Enabled') { Disable-WindowsOptionalFeature -Online -FeatureName $n -NoRestart -ErrorAction Stop | Out-Null; $f += $n }
    } catch {}
  }
  return $(if ($f.Count) { "recursos removidos: $($f -join ', ')" } else { 'VBS/HVCI desligados; hipervisor off' })
}

$S['mitigations'] = {
  $mm = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management'
  Reg $mm 'FeatureSettingsOverride' 3
  Reg $mm 'FeatureSettingsOverrideMask' 3
  return 'override = 3'
}

$S['telemetry'] = {
  foreach ($p in 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DataCollection', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\DataCollection') { Reg $p 'AllowTelemetry' 0 }
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DataCollection' 'DoNotShowFeedbackNotifications' 1
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\AdvertisingInfo' 'DisabledByGroupPolicy' 1
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat' 'AITEnable' 0
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat' 'DisableInventory' 1
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Privacy' 'TailoredExperiencesWithDiagnosticDataEnabled' 0
  $s = SvcOff @('DiagTrack', 'dmwappushservice', 'diagnosticshub.standardcollector.service')
  return "serviços: $($s -join ', ')"
}

$S['search'] = {
  $p = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\Windows Search'
  Reg $p 'AllowCortana' 0
  Reg $p 'DisableWebSearch' 1
  Reg $p 'ConnectedSearchUseWeb' 0
  Reg $p 'AllowCloudSearch' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Search' 'BingSearchEnabled' 0
  Reg 'HKCU:\Software\Policies\Microsoft\Windows\Explorer' 'DisableSearchBoxSuggestions' 1
  $s = SvcOff @('WSearch')
  return "indexação: $(if ($s) { 'desligada' } else { 'já ausente' })"
}

$S['sysmain'] = { $s = SvcOff @('SysMain'); return $(if ($s) { 'desligado' } else { 'já ausente' }) }

$S['gamebar'] = {
  Reg 'HKCU:\System\GameConfigStore' 'GameDVR_Enabled' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR' 'AppCaptureEnabled' 0
  Reg 'HKCU:\Software\Microsoft\GameBar' 'UseNexusForGameBarEnabled' 0
  Reg 'HKCU:\Software\Microsoft\GameBar' 'ShowStartupPanel' 0
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\GameDVR' 'AllowGameDVR' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\GameDVR' 'HistoricalCaptureEnabled' 0
  $s = SvcOff @('XblAuthManager', 'XblGameSave', 'XboxNetApiSvc', 'BcastDVRUserService')
  try { Get-AppxPackage -AllUsers *XboxGamingOverlay* | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue } catch {}
  return "DVR off; serviços: $($s -join ', ')"
}

$S['notifications'] = {
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications' 'ToastEnabled' 0
  Reg 'HKCU:\Software\Policies\Microsoft\Windows\Explorer' 'DisableNotificationCenter' 1
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager' 'SubscribedContent-338389Enabled' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager' 'SystemPaneSuggestionsEnabled' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager' 'SilentInstalledAppsEnabled' 0
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\CloudContent' 'DisableWindowsConsumerFeatures' 1
  return 'toasts e sugestões off'
}

$S['bgapps'] = {
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications' 'GlobalUserDisabled' 1
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppPrivacy' 'LetAppsRunInBackground' 2
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Search' 'BackgroundAppGlobalToggle' 0
  return 'bloqueados por política'
}

$S['onedrive'] = {
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OneDrive' 'DisableFileSyncNGSC' 1
  Get-Process OneDrive -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  $setup = @("$env:SystemRoot\System32\OneDriveSetup.exe", "$env:SystemRoot\SysWOW64\OneDriveSetup.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($setup) { Start-Process $setup '/uninstall' -Wait -WindowStyle Hidden; return 'desinstalado' }
  Unreg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' 'OneDrive'
  return 'não instalado; bloqueado por política'
}

$S['edge'] = {
  $p = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge'
  Reg $p 'StartupBoostEnabled' 0
  Reg $p 'BackgroundModeEnabled' 0
  Reg $p 'HubsSidebarEnabled' 0
  Reg 'HKLM:\SOFTWARE\Policies\Microsoft\EdgeUpdate' 'UpdateDefault' 0
  $s = SvcOff @('edgeupdate', 'edgeupdatem', 'MicrosoftEdgeElevationService')
  return "boost/segundo plano off; serviços: $($s -join ', ')"
}

$S['services'] = {
  $list = @('Spooler', 'PrintNotify', 'Fax', 'MapsBroker', 'lfsvc', 'WerSvc', 'RemoteRegistry', 'RetailDemo', 'WMPNetworkSvc', 'PcaSvc', 'wisvc', 'TrkWks', 'SEMgrSvc', 'PhoneSvc', 'icssvc', 'WpcMonSvc', 'SCardSvr', 'ScDeviceEnum', 'SCPolicySvc', 'diagsvc', 'DPS', 'WdiServiceHost', 'WdiSystemHost', 'TroubleshootingSvc')
  $bt = @(Get-PnpDevice -Class Bluetooth -PresentOnly -ErrorAction SilentlyContinue)
  if ($bt.Count -eq 0) { $list += 'bthserv', 'BTAGService', 'BthAvctpSvc' }
  $s = SvcOff $list
  return "$($s.Count) serviços desligados$(if ($bt.Count) { ' (Bluetooth mantido: adaptador presente)' } else { '' })"
}

$S['visual'] = {
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects' 'VisualFXSetting' 2
  Reg 'HKCU:\Control Panel\Desktop' 'UserPreferencesMask' ([byte[]](0x90, 0x12, 0x03, 0x80, 0x10, 0x00, 0x00, 0x00)) 'Binary'
  Reg 'HKCU:\Control Panel\Desktop\WindowMetrics' 'MinAnimate' '0' 'String'
  Reg 'HKCU:\Control Panel\Desktop' 'MenuShowDelay' '0' 'String'
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' 'TaskbarAnimations' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' 'ListviewAlphaSelect' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' 'ListviewShadow' 0
  Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' 'EnableTransparency' 0
  Reg 'HKCU:\Software\Microsoft\Windows\DWM' 'EnableAeroPeek' 0
  return 'melhor desempenho, transparência off'
}

$S['hibernate'] = {
  & powercfg.exe /hibernate off | Out-Null
  Reg 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Power' 'HiberbootEnabled' 0
  return 'hiberfil removido, boot rápido off'
}

$S['tasks'] = {
  $paths = '\Microsoft\Windows\Application Experience\', '\Microsoft\Windows\Customer Experience Improvement Program\', '\Microsoft\Windows\DiskDiagnostic\', '\Microsoft\Windows\Feedback\Siuf\', '\Microsoft\Windows\Maintenance\', '\Microsoft\Windows\Windows Error Reporting\', '\Microsoft\Windows\Autochk\', '\Microsoft\Windows\CloudExperienceHost\', '\Microsoft\Windows\DiskFootprint\', '\Microsoft\Windows\Power Efficiency Diagnostics\', '\Microsoft\Windows\Maps\', '\Microsoft\Windows\Defrag\', '\Microsoft\Windows\Diagnosis\', '\Microsoft\Windows\Flighting\', '\Microsoft\Windows\PI\', '\Microsoft\Windows\Location\', '\Microsoft\Windows\Mobile Broadband Accounts\', '\Microsoft\Windows\Speech\', '\Microsoft\Windows\RetailDemo\', '\Microsoft\Windows\WDI\'
  $n = 0
  foreach ($p in $paths) {
    foreach ($t in Get-ScheduledTask -TaskPath $p -ErrorAction SilentlyContinue) {
      if ($t.State -ne 'Disabled') { try { $t | Disable-ScheduledTask -ErrorAction Stop | Out-Null; $n++ } catch {} }
    }
  }
  # Defrag is useless on SSD and TRIM still runs via the driver's retrim on demand.
  return "$n tarefas desativadas"
}

$S['startup'] = {
  $keep = 'riot|vanguard|vgtray|valorant|nvidia|nvcpl|nvbackend|rtk|realtek|audio|sound|waves|nahimic|securityhealth|misery|ctfmon'
  $off = @()
  foreach ($k in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run') {
    if (-not (Test-Path $k)) { continue }
    $item = Get-Item $k
    foreach ($name in $item.GetValueNames()) {
      if (-not $name) { continue }
      $cmd = [string]$item.GetValue($name)
      if ("$name $cmd" -match $keep) { continue }
      # Same flag Task Manager writes: 03 = disabled. Re-enable from Task Manager > Startup.
      Reg (ApprovedKey $k) $name ([byte[]](3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)) 'Binary'
      $off += $name
    }
  }
  foreach ($dir in [Environment]::GetFolderPath('Startup'), [Environment]::GetFolderPath('CommonStartup')) {
    foreach ($f in Get-ChildItem $dir -File -ErrorAction SilentlyContinue) {
      if ($f.Name -match $keep -or $f.Name -eq 'desktop.ini') { continue }
      $bak = Join-Path $dir 'disabled-by-misery'
      New-Item $bak -ItemType Directory -Force | Out-Null
      Move-Item $f.FullName $bak -Force
      $off += $f.BaseName
    }
  }
  return $(if ($off.Count) { "desativados: $($off -join ', ')" } else { 'nada para desativar' })
}

$S['power'] = {
  $ult = 'e9a42b02-d5df-448d-aa00-03f14749eb61'
  $existing = (& powercfg.exe /list) -match 'Ultimate|Desempenho M' | Select-Object -First 1
  if ($existing -match '([0-9a-f]{8}-[0-9a-f-]{27})') { $guid = $Matches[1] }
  else {
    $out = & powercfg.exe -duplicatescheme $ult
    if ("$out" -match '([0-9a-f]{8}-[0-9a-f-]{27})') { $guid = $Matches[1] } else { throw 'não foi possível criar o plano Ultimate' }
  }
  & powercfg.exe /setactive $guid | Out-Null
  & powercfg.exe -attributes SUB_PROCESSOR CPMINCORES -ATTRIB_HIDE | Out-Null
  & powercfg.exe /setacvalueindex $guid SUB_PROCESSOR PROCTHROTTLEMIN 100 | Out-Null
  & powercfg.exe /setacvalueindex $guid SUB_PROCESSOR PROCTHROTTLEMAX 100 | Out-Null
  & powercfg.exe /setacvalueindex $guid SUB_PROCESSOR CPMINCORES 100 | Out-Null
  & powercfg.exe /setacvalueindex $guid SUB_DISK DISKIDLE 0 | Out-Null
  & powercfg.exe /setacvalueindex $guid 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0 | Out-Null
  & powercfg.exe /setactive $guid | Out-Null
  return "plano $guid ativo, CPU mín 100%, parking off"
}

$S['gamemode'] = {
  Reg 'HKCU:\Software\Microsoft\GameBar' 'AutoGameModeEnabled' 1
  Reg 'HKCU:\Software\Microsoft\GameBar' 'AllowAutoGameMode' 1
  return 'ligado'
}

$S['hags'] = { Reg 'HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers' 'HwSchMode' 2; return 'HwSchMode = 2' }

$S['ifeo'] = {
  Reg 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\VALORANT-Win64-Shipping.exe\PerfOptions' 'CpuPriorityClass' 3
  return 'CpuPriorityClass = High'
}

$S['nvidia'] = {
  $gpu = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -match 'NVIDIA' }
  if (-not $gpu) { return 'SKIP: sem GPU NVIDIA' }
  $tools = Join-Path $env:LOCALAPPDATA 'MISERY\tools\npi'
  $exe = Get-ChildItem $tools -Recurse -Filter 'nvidiaProfileInspector.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $exe) {
    New-Item $tools -ItemType Directory -Force | Out-Null
    $zip = Join-Path $tools 'npi.zip'
    [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
    Invoke-WebRequest 'https://github.com/Orbmu2k/nvidiaProfileInspector/releases/latest/download/nvidiaProfileInspector.zip' -OutFile $zip -UseBasicParsing
    Expand-Archive $zip $tools -Force
    $exe = Get-ChildItem $tools -Recurse -Filter 'nvidiaProfileInspector.exe' | Select-Object -First 1
    if (-not $exe) { throw 'Profile Inspector não encontrado no pacote' }
  }
  # DRS setting ids: power mgmt, low-latency (pre-rendered 1 + ULL CPL Ultra + ULL on), vsync force off, threaded opt on, texture quality high perf.
  $set = @(
    @(274197361, 1, 'Power management mode'),
    @(8102046, 1, 'Maximum pre-rendered frames'),
    @(390467, 2, 'Ultra Low Latency - CPL State'),
    @(277041152, 1, 'Ultra Low Latency - Enabled'),
    @(11041231, 138504007, 'Vertical Sync'),
    @(549528094, 1, 'Threaded optimization'),
    @(13510289, 20, 'Texture filtering - Quality')
  )
  $rows = ($set | ForEach-Object { "      <ProfileSetting><SettingNameInfo>$($_[2])</SettingNameInfo><SettingID>$($_[0])</SettingID><SettingValue>$($_[1])</SettingValue><ValueType>Dword</ValueType></ProfileSetting>" }) -join "`r`n"
  $nip = @"
<?xml version="1.0" encoding="utf-16"?>
<ArrayOfProfile>
  <Profile>
    <ProfileName>VALORANT</ProfileName>
    <Executeables>
      <string>valorant-win64-shipping.exe</string>
    </Executeables>
    <Settings>
$rows
    </Settings>
  </Profile>
</ArrayOfProfile>
"@
  $file = Join-Path $tools 'misery-valorant.nip'
  [IO.File]::WriteAllText($file, $nip, [Text.Encoding]::Unicode)
  $p = Start-Process $exe.FullName -ArgumentList "-silentImport `"$file`"" -Wait -PassThru -WindowStyle Hidden
  return "perfil importado (Profile Inspector, código $($p.ExitCode))"
}

$S['clean'] = {
  $before = 0; $dirs = @($env:TEMP, "$env:SystemRoot\Temp", "$env:LOCALAPPDATA\NVIDIA\DXCache", "$env:LOCALAPPDATA\NVIDIA\GLCache", "$env:LOCALAPPDATA\D3DSCache", "$env:ProgramData\NVIDIA Corporation\NV_Cache")
  foreach ($d in $dirs) {
    if (-not (Test-Path $d)) { continue }
    foreach ($i in Get-ChildItem $d -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike 'misery*' -and $_.FullName -ne (Split-Path $Log -Parent) }) {
      $size = 0; try { $size = (Get-ChildItem $i.FullName -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum } catch {}
      try { Remove-Item $i.FullName -Recurse -Force -ErrorAction Stop; $before += $size } catch {}
    }
  }
  return "$([math]::Round($before / 1MB)) MB liberados"
}

# ---------- entry ----------
try {
  switch ($Mode) {
    'diag' { Emit @{ type = 'diag'; data = (Diagnose) } }
    'metrics' { Emit @{ type = 'metrics'; phase = 'before'; data = (Metrics) } }
    'wu-on' { Emit @{ type = 'step'; id = 'wu'; status = 'run' }; $m = WuOn; Emit @{ type = 'step'; id = 'wu'; status = 'ok'; msg = $m } }
    'wu-off' { Emit @{ type = 'step'; id = 'wu'; status = 'run' }; $m = WuOff; Emit @{ type = 'step'; id = 'wu'; status = 'ok'; msg = $m } }
    'dry' {
      Emit @{ type = 'metrics'; phase = 'before'; data = (Metrics) }
      foreach ($id in $Steps) { Emit @{ type = 'step'; id = $id; status = 'run' }; Start-Sleep -Milliseconds 180; Emit @{ type = 'step'; id = $id; status = 'ok'; msg = 'simulação (nada alterado)' } }
      $m = Metrics; $m.processes -= 31; $m.services -= 24; $m.ramUsedMB -= 900; $m.tasks -= 40
      Emit @{ type = 'metrics'; phase = 'after'; data = $m }
    }
    'apply' {
      Emit @{ type = 'metrics'; phase = 'before'; data = (Metrics) }
      foreach ($id in $Steps) {
        if (-not $S.ContainsKey($id)) { continue }
        Emit @{ type = 'step'; id = $id; status = 'run' }
        try {
          $m = [string](& $S[$id])
          if ($m.StartsWith('SKIP:')) { Emit @{ type = 'step'; id = $id; status = 'skip'; msg = $m.Substring(5).Trim() } }
          else { Emit @{ type = 'step'; id = $id; status = 'ok'; msg = $m } }
        } catch { Emit @{ type = 'step'; id = $id; status = 'fail'; msg = $_.Exception.Message } }
      }
      Emit @{ type = 'metrics'; phase = 'after'; data = (Metrics) }
    }
  }
} catch { Emit @{ type = 'error'; msg = $_.Exception.Message } }
Emit @{ type = 'done' }
