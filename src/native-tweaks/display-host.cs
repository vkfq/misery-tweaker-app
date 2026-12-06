// MISERY display host. Runs inside a helper PowerShell process, reads commands on stdin,
// answers one JSON line per command on stdout. Restores the original monitor state when
// told to, when stdin closes, or when the parent (MISERY) process disappears.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Threading;

public static class DispHost {
  [DllImport("ntdll.dll")] static extern int NtQueryTimerResolution(out uint min, out uint max, out uint cur);
  [DllImport("powrprof.dll")] static extern uint PowerGetActiveScheme(IntPtr root, out IntPtr guid);
  [DllImport("powrprof.dll")] static extern uint PowerReadFriendlyName(IntPtr root, IntPtr scheme, IntPtr sub, IntPtr set, byte[] buf, ref uint size);
  [DllImport("kernel32.dll")] static extern IntPtr LocalFree(IntPtr p);

  static string Esc(string v) { return v.Replace("\\", "/").Replace("\"", "'"); }

  /** Live proof: current kernel timer resolution (ms) and the active power plan's name. */
  static string Sys() {
    uint mn, mx, cur; NtQueryTimerResolution(out mn, out mx, out cur);
    string plan = "";
    IntPtr g;
    if (PowerGetActiveScheme(IntPtr.Zero, out g) == 0) {
      uint size = 0; PowerReadFriendlyName(IntPtr.Zero, g, IntPtr.Zero, IntPtr.Zero, null, ref size);
      var buf = new byte[size];
      if (PowerReadFriendlyName(IntPtr.Zero, g, IntPtr.Zero, IntPtr.Zero, buf, ref size) == 0) plan = System.Text.Encoding.Unicode.GetString(buf).TrimEnd((char)0);
      LocalFree(g);
    }
    return "{\"ok\":true,\"timerMs\":" + (cur / 10000.0).ToString("0.000", CultureInfo.InvariantCulture) + ",\"plan\":\"" + Esc(plan) + "\"}";
  }

  static string Procs() {
    var names = new System.Collections.Generic.HashSet<string>();
    foreach (var p in Process.GetProcesses()) { try { names.Add(p.ProcessName.ToLowerInvariant() + ".exe"); } catch { } p.Dispose(); }
    var sb = new System.Text.StringBuilder("{\"ok\":true,\"names\":[");
    bool first = true;
    foreach (var n in names) { if (!first) sb.Append(','); first = false; sb.Append('"').Append(Esc(n)).Append('"'); }
    return sb.Append("]}").ToString();
  }

  [DllImport("gdi32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateDC(string drv, string dev, string o, IntPtr d);
  [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern bool GetDeviceGammaRamp(IntPtr dc, ushort[] ramp);
  [DllImport("gdi32.dll")] static extern bool SetDeviceGammaRamp(IntPtr dc, ushort[] ramp);
  [DllImport("Magnification.dll")] static extern bool MagInitialize();
  [DllImport("Magnification.dll")] static extern bool MagUninitialize();
  [DllImport("Magnification.dll")] static extern bool MagSetFullscreenColorEffect(float[] m);

  delegate bool MonEnum(IntPtr h, IntPtr dc, IntPtr r, IntPtr d);
  [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonEnum cb, IntPtr d);
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct MONITORINFOEX { public int cb; public int l, t, r, b, wl, wt, wr, wb; public uint flags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dev; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr h, ref MONITORINFOEX mi);

  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct PHYS { public IntPtr h; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string desc; }
  [DllImport("dxva2.dll")] static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr h, out uint n);
  [DllImport("dxva2.dll")] static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr h, uint n, [Out] PHYS[] a);
  [DllImport("dxva2.dll")] static extern bool GetMonitorBrightness(IntPtr h, out uint min, out uint cur, out uint max);
  [DllImport("dxva2.dll")] static extern bool SetMonitorBrightness(IntPtr h, uint v);

  class Panel { public string dev; public ushort[] orig; }
  class Ddc { public IntPtr h; public uint min, max, orig; public bool changed; }

  static readonly List<Panel> panels = new List<Panel>();
  static readonly List<Ddc> ddcs = new List<Ddc>();
  static readonly object gate = new object();
  static ushort[] current; // ramp we want on screen (null = untouched)
  static bool magOn;

  static void Discover() {
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (h, dc, r, d) => {
      var mi = new MONITORINFOEX(); mi.cb = Marshal.SizeOf(typeof(MONITORINFOEX));
      if (GetMonitorInfo(h, ref mi)) {
        IntPtr mdc = CreateDC(null, mi.dev, null, IntPtr.Zero);
        if (mdc != IntPtr.Zero) {
          var ramp = new ushort[768];
          if (GetDeviceGammaRamp(mdc, ramp)) panels.Add(new Panel { dev = mi.dev, orig = ramp });
          DeleteDC(mdc);
        }
      }
      uint n;
      if (GetNumberOfPhysicalMonitorsFromHMONITOR(h, out n) && n > 0) {
        var arr = new PHYS[n];
        if (GetPhysicalMonitorsFromHMONITOR(h, n, arr)) {
          foreach (var p in arr) {
            uint mn, cur, mx;
            if (GetMonitorBrightness(p.h, out mn, out cur, out mx) && mx > mn) ddcs.Add(new Ddc { h = p.h, min = mn, max = mx, orig = cur });
          }
        }
      }
      return true;
    }, IntPtr.Zero);
  }

  static bool SetAll(Func<Panel, ushort[]> pick) {
    bool ok = true;
    foreach (var p in panels) {
      IntPtr dc = CreateDC(null, p.dev, null, IntPtr.Zero);
      if (dc == IntPtr.Zero) { ok = false; continue; }
      ok &= SetDeviceGammaRamp(dc, pick(p));
      DeleteDC(dc);
    }
    return ok;
  }

  // Tanner Helland's Kelvin → RGB fit, normalised so 6500 K = (1,1,1).
  static double[] Kelvin(double k) {
    Func<double, double[]> raw = (kk) => {
      double t = kk / 100.0, r, g, b;
      r = t <= 66 ? 255 : 329.698727446 * Math.Pow(t - 60, -0.1332047592);
      g = t <= 66 ? 99.4708025861 * Math.Log(t) - 161.1195681661 : 288.1221695283 * Math.Pow(t - 60, -0.0755148492);
      b = t >= 66 ? 255 : (t <= 19 ? 0 : 138.5177312231 * Math.Log(t - 10) - 305.0447927307);
      return new[] { r, g, b };
    };
    var c = raw(k); var n = raw(6500);
    for (int i = 0; i < 3; i++) c[i] = Math.Max(0, Math.Min(1, c[i] / n[i]));
    return c;
  }

  static ushort[] BuildRamp(double temp, double gamma, double contrast) {
    var ramp = new ushort[768];
    var k = Kelvin(temp);
    for (int i = 0; i < 256; i++) {
      double x = i / 255.0;
      double v = Math.Pow(x, 1.0 / gamma);
      v = (v - 0.5) * contrast + 0.5;
      for (int c = 0; c < 3; c++) {
        double o = Math.Max(0, Math.Min(1, v * k[c]));
        ramp[c * 256 + i] = (ushort)Math.Round(o * 65535);
      }
    }
    return ramp;
  }

  static bool SetSaturation(double s) {
    if (Math.Abs(s - 1) < 0.001) {
      if (magOn) { MagSetFullscreenColorEffect(Identity()); MagUninitialize(); magOn = false; }
      return true;
    }
    if (!magOn) { if (!MagInitialize()) return false; magOn = true; }
    double lr = 0.2126, lg = 0.7152, lb = 0.0722, i = 1 - s;
    var m = new float[] {
      (float)(lr * i + s), (float)(lr * i), (float)(lr * i), 0, 0,
      (float)(lg * i), (float)(lg * i + s), (float)(lg * i), 0, 0,
      (float)(lb * i), (float)(lb * i), (float)(lb * i + s), 0, 0,
      0, 0, 0, 1, 0,
      0, 0, 0, 0, 1 };
    return MagSetFullscreenColorEffect(m);
  }

  static float[] Identity() { var m = new float[25]; for (int i = 0; i < 5; i++) m[i * 6] = 1; return m; }

  static void RestoreAll() {
    lock (gate) {
      current = null;
      SetAll(p => p.orig);
      if (magOn) { MagSetFullscreenColorEffect(Identity()); MagUninitialize(); magOn = false; }
      foreach (var d in ddcs) if (d.changed) { SetMonitorBrightness(d.h, d.orig); d.changed = false; }
    }
  }

  static string Info() {
    int pct = -1;
    if (ddcs.Count > 0) {
      uint mn, cur, mx;
      if (GetMonitorBrightness(ddcs[0].h, out mn, out cur, out mx) && mx > mn) pct = (int)Math.Round((cur - mn) * 100.0 / (mx - mn));
    }
    return "{\"ok\":true,\"panels\":" + panels.Count + ",\"ddc\":" + (ddcs.Count > 0 ? "true" : "false") + ",\"brightness\":" + pct + "}";
  }

  static double D(string s) { return double.Parse(s, CultureInfo.InvariantCulture); }

  public static void Run(int parentPid) {
    Discover();
    // Watchdog: restore if MISERY dies; re-assert the ramp in case a game or mode change reset it.
    new Thread(() => {
      while (true) {
        Thread.Sleep(2500);
        bool alive = true;
        try { Process.GetProcessById(parentPid); } catch { alive = false; }
        if (!alive) { RestoreAll(); Environment.Exit(0); }
        lock (gate) { if (current != null) { var r = current; SetAll(p => r); } }
      }
    }) { IsBackground = true }.Start();

    Console.WriteLine(Info());
    string line;
    while ((line = Console.ReadLine()) != null) {
      var a = line.Trim().Split(' ');
      string res;
      try {
        switch (a[0]) {
          case "apply": { // apply <sat> <tempK> <gamma> <contrast>
            bool okS = SetSaturation(D(a[1]));
            bool okR;
            lock (gate) {
              var r = BuildRamp(D(a[2]), D(a[3]), D(a[4]));
              okR = SetAll(p => r);
              current = okR ? r : null;
            }
            res = "{\"ok\":" + (okS && okR ? "true" : "false") + ",\"sat\":" + (okS ? "true" : "false") + ",\"ramp\":" + (okR ? "true" : "false") + "}";
            break;
          }
          case "bright": { // bright <0-100>
            double pct = D(a[1]);
            bool ok = ddcs.Count > 0;
            foreach (var d in ddcs) { ok &= SetMonitorBrightness(d.h, (uint)Math.Round(d.min + (d.max - d.min) * pct / 100.0)); d.changed = true; }
            res = "{\"ok\":" + (ok ? "true" : "false") + "}";
            break;
          }
          case "restore": RestoreAll(); res = "{\"ok\":true}"; break;
          case "info": res = Info(); break;
          case "sys": res = Sys(); break;
          case "procs": res = Procs(); break;
          default: res = "{\"ok\":false,\"error\":\"unknown command\"}"; break;
        }
      } catch (Exception e) { res = "{\"ok\":false,\"error\":\"" + e.Message.Replace("\\", "/").Replace("\"", "'") + "\"}"; }
      Console.WriteLine(res);
    }
    RestoreAll(); // stdin closed: MISERY is quitting
  }
}
