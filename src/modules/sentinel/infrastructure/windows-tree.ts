// RF-SENTINEL-021, VT-09. Un supervisor de main por operación. Nunca recibe una orden del renderer.
import { spawn } from 'node:child_process';
import { win32 } from 'node:path';
import { buildChildEnv } from './env-builder';

// El supervisor retiene el handle del host ANTES de pedirle una respuesta por el canal de
// Electron. Si el PID se recicló, ese canal ya no puede responder. La asignación usa el
// handle retenido. Ni la terminación ni la comprobación posterior vuelven a usar el PID.
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
public static class NousTree {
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
  [StructLayout(LayoutKind.Sequential)]
  struct Counts {
    public long User, Kernel, PeriodUser, PeriodKernel;
    public uint Faults, Total, Active, Terminated;
  }
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern IntPtr CreateJobObjectW(IntPtr security, IntPtr name);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool SetInformationJobObject(IntPtr job, int kind, ref Limits info, int length);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool TerminateJobObject(IntPtr job, uint exitCode);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool QueryInformationJobObject(IntPtr job, int kind, out Counts info, int length, IntPtr size);
  [DllImport("kernel32.dll")]
  static extern bool CloseHandle(IntPtr handle);
  static uint Active(IntPtr job) {
    Counts counts;
    if (!QueryInformationJobObject(job, 1, out counts, Marshal.SizeOf(typeof(Counts)), IntPtr.Zero))
      throw new Win32Exception();
    return counts.Active;
  }
  public static void Watch(int pid) {
    using (var host = Process.GetProcessById(pid)) {
      IntPtr target = host.Handle;
      if (host.HasExited) throw new InvalidOperationException();
      IntPtr job = CreateJobObjectW(IntPtr.Zero, IntPtr.Zero);
      if (job == IntPtr.Zero) throw new Win32Exception();
      try {
        var limits = new Limits { Flags = 0x2000 }; // KILL_ON_JOB_CLOSE, sin breakaway
        if (!SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(typeof(Limits))))
          throw new Win32Exception();
        Console.WriteLine("PINNED");
        if (Console.ReadLine() != "BIND") return;
        if (host.HasExited || !AssignProcessToJobObject(job, target) || Active(job) != 1)
          throw new Win32Exception();
        Console.WriteLine("BOUND");
        // EOF si se pierde main. El Job también se cierra si cae este supervisor.
        Console.ReadLine();
        if (Active(job) != 0 && !TerminateJobObject(job, 1)) throw new Win32Exception();
        var elapsed = Stopwatch.StartNew();
        while (Active(job) != 0) {
          if (elapsed.ElapsedMilliseconds >= 2500) throw new TimeoutException();
          Thread.Sleep(10);
        }
        Console.WriteLine("EMPTY");
      } finally { CloseHandle(job); }
    }
  }
}
'@
[NousTree]::Watch([int]$env:HOST_PID)
`;

export interface WindowsTree {
  /** Solo observación local. Nunca se usa para terminar procesos. */
  readonly supervisorPid: number | undefined;
  pinned: Promise<boolean>;
  bind(): Promise<boolean>;
  closed: Promise<boolean>;
  close(): Promise<boolean>;
}

export function watchWindowsTree(pid: number, tempDir: string): WindowsTree {
  const root = process.env['SystemRoot'];
  if (
    process.platform !== 'win32' ||
    !root ||
    !win32.isAbsolute(root) ||
    !Number.isSafeInteger(pid) ||
    pid < 1 ||
    pid === process.pid
  )
    throw Error('E-PROCESS');
  const system = win32.join(root, 'System32');
  const ps = win32.join(system, 'WindowsPowerShell', 'v1.0');
  const env = buildChildEnv({
    base: process.env,
    tempDir,
    set: {
      HOST_PID: String(pid),
      PATH: [system, root, ps].join(';'),
      PSModulePath: win32.join(ps, 'Modules'),
    },
  });
  const helper = spawn(
    win32.join(ps, 'powershell.exe'),
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', SCRIPT],
    { cwd: system, env, shell: false, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] },
  );
  const pinned = Promise.withResolvers<boolean>();
  const bound = Promise.withResolvers<boolean>();
  const closed = Promise.withResolvers<boolean>();
  let phase: 'init' | 'pinned' | 'binding' | 'bound' | 'empty' | 'failed' = 'init';
  let closing = false;
  const fail = () => {
    if (phase === 'failed') return;
    phase = 'failed';
    pinned.resolve(false);
    bound.resolve(false);
    closed.resolve(false);
    helper.stdin.destroy();
    if (helper.exitCode === null && helper.signalCode === null) {
      try {
        helper.kill();
      } catch {
        /* No hay confirmación. main bloqueará el perfil. */
      }
    }
  };
  let timer = setTimeout(fail, 12000);
  let buffer = '';
  helper.on('error', fail);
  helper.stdin.on('error', fail);
  helper.stdout.on('error', fail);
  helper.stdout.setEncoding('utf8');
  helper.stdout.on('data', (s: string) => {
    buffer += s;
    if (buffer.length > 128) return fail();
    for (let end = buffer.indexOf('\n'); end !== -1; end = buffer.indexOf('\n')) {
      const line = buffer.slice(0, end).trimEnd();
      buffer = buffer.slice(end + 1);
      if (phase === 'init' && line === 'PINNED') {
        phase = 'pinned';
        pinned.resolve(true);
      } else if (phase === 'binding' && line === 'BOUND') {
        phase = 'bound';
        if (!closing) clearTimeout(timer);
        bound.resolve(!closing);
      } else if (closing && phase === 'bound' && line === 'EMPTY') {
        phase = 'empty';
      } else return fail();
    }
  });
  helper.once('close', (code) => {
    clearTimeout(timer);
    pinned.resolve(false);
    bound.resolve(false);
    closed.resolve(code === 0 && phase === 'empty' && !buffer);
  });
  return {
    supervisorPid: helper.pid,
    pinned: pinned.promise,
    bind() {
      if (closing || phase !== 'pinned') return Promise.resolve(false);
      phase = 'binding';
      helper.stdin.write('BIND\n');
      return bound.promise;
    },
    closed: closed.promise,
    close() {
      if (!closing) {
        closing = true;
        clearTimeout(timer);
        if (helper.exitCode === null && helper.signalCode === null) {
          timer = setTimeout(fail, 4000);
          helper.stdin.end('STOP\n');
        }
      }
      return closed.promise;
    },
  };
}
