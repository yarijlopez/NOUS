// PoC-06, candidato A. Un utilityProcess por pestaña. Antes de crear ConPTY se asigna el
// propio host a un Job Object anónimo. Su único handle duradero pertenece al host, no es
// heredable y Windows lo cierra también ante un fallo. No se termina ningún proceso por PID.
import { execFile } from 'node:child_process';
import { win32 } from 'node:path';
import { promisify } from 'node:util';
import { buildChildEnv } from '../../sentinel/public';

const run = promisify(execFile);

// Script constante. No recibe rutas del proyecto, texto del terminal ni parámetros del renderer.
// PowerShell compila el enlace Win32 en su proceso sin instalar módulos ni generar un ejecutable.
const SETUP = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
public static class NousJob {
  [StructLayout(LayoutKind.Sequential)]
  struct Limits {
    public long ProcessTime, JobTime;
    public uint Flags;
    public UIntPtr MinWorkingSet, MaxWorkingSet;
    public uint ActiveProcesses;
    public UIntPtr Affinity;
    public uint Priority, Scheduling;
    public ulong ReadOps, WriteOps, OtherOps, ReadBytes, WriteBytes, OtherBytes;
    public UIntPtr ProcessMemory, JobMemory, PeakProcessMemory, PeakJobMemory;
  }
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern IntPtr CreateJobObjectW(IntPtr security, IntPtr name);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool SetInformationJobObject(IntPtr job, int kind, ref Limits info, int length);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool DuplicateHandle(IntPtr source, IntPtr handle, IntPtr target, out IntPtr copy,
                                     uint access, bool inherit, uint options);
  [DllImport("kernel32.dll")]
  static extern bool CloseHandle(IntPtr handle);
  public static void Protect(int pid) {
    using (var host = Process.GetProcessById(pid))
    using (var helper = Process.GetCurrentProcess()) {
      // Fijar la identidad del padre antes de comprobar el tiempo, incluso si termina ahora.
      IntPtr parent = host.Handle;
      if (host.HasExited || host.StartTime.ToUniversalTime() > helper.StartTime.ToUniversalTime())
        throw new InvalidOperationException();
      IntPtr job = CreateJobObjectW(IntPtr.Zero, IntPtr.Zero);
      if (job == IntPtr.Zero) throw new Win32Exception();
      try {
        var limits = new Limits { Flags = 0x2000 }; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        IntPtr owned;
        if (!SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(typeof(Limits))) ||
            !DuplicateHandle(helper.Handle, job, parent, out owned, 0, false, 2) ||
            !AssignProcessToJobObject(job, parent)) throw new Win32Exception();
      } finally { CloseHandle(job); }
    }
  }
}
'@
[NousJob]::Protect([int]$env:PTY_OWNER_PID)
[Console]::Write('OK')
`;

// Uso exclusivo del host desechable, nunca desde main ni desde el proceso de pruebas.
export async function protectPtyHost(): Promise<void> {
  const root = process.env['SystemRoot'];
  if (process.platform !== 'win32' || !root || !win32.isAbsolute(root)) throw new Error('E-PROCESS');
  const system = win32.join(root, 'System32');
  const ps = win32.join(system, 'WindowsPowerShell', 'v1.0');
  const env = buildChildEnv({
    base: process.env,
    inherit: ['TEMP', 'TMP', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA', 'ProgramFiles'],
    set: {
      PTY_OWNER_PID: String(process.pid),
      PATH: [system, root, ps].join(';'),
      PSModulePath: win32.join(ps, 'Modules'),
    },
  });
  const { stdout } = await run(
    win32.join(ps, 'powershell.exe'),
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', SETUP],
    { env, cwd: system, windowsHide: true, timeout: 12000, maxBuffer: 16384 },
  );
  if (stdout.trim() !== 'OK') throw new Error('E-PROCESS');
}
