export type TweakTab = 'MOUSE' | 'KEYBOARD' | 'PERFORMANCE'
export type TweakId =
  | 'mouse-accel' | 'markc' | 'hid-mouse'
  | 'filter-keys' | 'sticky-keys' | 'toggle-keys' | 'key-repeat' | 'hid-kbd'
  | 'priority-sep' | 'power-plan' | 'usb-suspend' | 'hags' | 'telemetry' | 'timer' | 'net-throttle'

export interface TweakMeta {
  id: TweakId
  tab: TweakTab
  title: string
  desc: string
  admin: boolean
  essential: boolean
  note?: string
}

export interface TweakResult { ok: boolean; error?: string }

// Order matters for presets: power-plan runs before usb-suspend so the suspend change lands on the new plan.
export const TWEAKS: TweakMeta[] = [
  { id: 'mouse-accel', tab: 'MOUSE', title: 'Disable Mouse Acceleration', desc: 'Turns off "Enhance pointer precision" (MouseSpeed, MouseThreshold1/2 = 0) for true 1:1 aim.', admin: false, essential: true },
  { id: 'markc', tab: 'MOUSE', title: '1:1 Curve (MarkC)', desc: 'Writes a flat linear SmoothMouseXCurve / SmoothMouseYCurve so Windows applies no scaling.', admin: false, essential: false, note: 'Sign out to apply' },
  { id: 'hid-mouse', tab: 'MOUSE', title: 'Disable Mouse HID Power Saving', desc: 'Stops Windows from suspending your mouse to save power, keeping the sensor fully responsive.', admin: true, essential: false },

  { id: 'filter-keys', tab: 'KEYBOARD', title: 'Disable Filter Keys', desc: 'Stops Windows ignoring or delaying rapid repeated keystrokes.', admin: false, essential: true },
  { id: 'sticky-keys', tab: 'KEYBOARD', title: 'Disable Sticky Keys', desc: 'Removes the 5× Shift accessibility prompt and shortcut.', admin: false, essential: true },
  { id: 'toggle-keys', tab: 'KEYBOARD', title: 'Disable Toggle Keys', desc: 'Removes the beep and prompt on Caps / Num / Scroll Lock.', admin: false, essential: true },
  { id: 'key-repeat', tab: 'KEYBOARD', title: 'Max Key Repeat Rate', desc: 'Shortest repeat delay and fastest repeat speed (KeyboardDelay = 0, KeyboardSpeed = 31).', admin: false, essential: true },
  { id: 'hid-kbd', tab: 'KEYBOARD', title: 'Disable Keyboard HID Power Saving', desc: 'Prevents automatic USB / HID suspension on keyboards.', admin: true, essential: false },

  { id: 'priority-sep', tab: 'PERFORMANCE', title: 'Prioritize Foreground Programs', desc: 'Sets Win32PrioritySeparation to 0x26 so the active game window gets short, variable, boosted quanta.', admin: true, essential: true },
  { id: 'power-plan', tab: 'PERFORMANCE', title: 'High Performance Power Plan', desc: 'Activates High Performance (or creates Ultimate Performance) via powercfg. Restores your previous plan.', admin: false, essential: false },
  { id: 'usb-suspend', tab: 'PERFORMANCE', title: 'Disable USB Selective Suspend', desc: 'Stops Windows powering down USB ports on the active power plan (AC and battery).', admin: false, essential: false },
  { id: 'hags', tab: 'PERFORMANCE', title: 'Hardware-Accelerated GPU Scheduling', desc: 'Enables HAGS (HwSchMode = 2) so the GPU manages its own memory scheduling.', admin: true, essential: false, note: 'Requires reboot' },
  { id: 'telemetry', tab: 'PERFORMANCE', title: 'Disable Telemetry Tasks', desc: 'Disables CEIP, Compatibility Appraiser and diagnostic scheduled tasks. Each task is re-enabled on restore.', admin: true, essential: false },
  { id: 'timer', tab: 'PERFORMANCE', title: '0.5 ms Timer Resolution', desc: 'Requests a 0.5 ms system timer via NtSetTimerResolution, reaffirmed every 5 s. Released when turned off or MISERY closes.', admin: false, essential: false, note: 'While MISERY runs' },
  { id: 'net-throttle', tab: 'PERFORMANCE', title: 'Network Throttling / Game Mode', desc: 'Disables NetworkThrottlingIndex, sets SystemResponsiveness to 10, turns off Game DVR and enables Game Mode.', admin: true, essential: true }
]
