// GitService de solo lectura (RF-PROJ-003; ARCHITECTURE §9.4; SECURITY: procesos hijos).
// Nunca modifica el repositorio: `--no-optional-locks` y GIT_OPTIONAL_LOCKS=0 impiden que `git status` reescriba el
// índice; `core.fsmonitor=false` evita lanzar el monitor configurado; ninguna orden ejecuta hooks ni accede a remotos
// (no hay fetch, pull, push ni ls-remote). Argumentos en lista, sin shell y con entorno mínimo (EnvBuilder).
// El contenido del proyecto es dato: `git status` puede pasar un archivo por el filtro `clean` que configure el
// repositorio (entradas «racy» del índice), así que antes se leen los controladores de filtro configurados y se
// anulan para esa orden. Si la configuración no se puede leer, no se consulta el estado (revisión GIT-07, 1).
import { execFile } from 'node:child_process';
import { buildChildEnv, type SecretDetector } from '../../sentinel/public';

import type { GitInfo, GitRemote, GitTreeState } from '../domain/git';

export type { GitInfo, GitRemote, GitTreeState };

interface Exec {
  readonly code: number;
  readonly stdout: string;
  /** Solo la presencia de diagnósticos, nunca su contenido. */
  readonly diagnostic?: boolean;
  readonly error?: 'enoent' | 'timeout';
}

const MAX_OUTPUT = 4 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

export type GitRunner = (args: readonly string[]) => Promise<Exec>;

export function createGitRunner(env: Readonly<Record<string, string | undefined>>): GitRunner {
  const childEnv = buildChildEnv({
    base: env,
    inherit: ['USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA'],
    // GIT_NO_LAZY_FETCH: en un clon parcial, `status` no descarga objetos ausentes (ni usa el transporte configurado).
    set: {
      GIT_OPTIONAL_LOCKS: '0',
      GIT_TERMINAL_PROMPT: '0',
      GCM_INTERACTIVE: 'never',
      GIT_NO_LAZY_FETCH: '1',
      LC_ALL: 'C',
    },
  });
  return (args) =>
    new Promise((resolve) => {
      execFile(
        'git',
        [
          '--no-optional-locks',
          '-c',
          'core.fsmonitor=false',
          '-c',
          'core.quotepath=false',
          // Ninguna orden de GitService accede a remotos: se prohíbe todo transporte.
          '-c',
          'protocol.allow=never',
          ...args,
        ],
        {
          env: childEnv,
          windowsHide: true,
          timeout: TIMEOUT_MS,
          maxBuffer: MAX_OUTPUT,
          encoding: 'utf8',
          shell: false,
        },
        (err, stdout, stderr) => {
          const diagnostic = Boolean(stderr);
          if (!err) return resolve({ code: 0, stdout, diagnostic });
          const e = err as NodeJS.ErrnoException & { killed?: boolean; code?: string | number };
          if (e.code === 'ENOENT') return resolve({ code: -1, stdout: '', error: 'enoent' });
          if (e.killed) return resolve({ code: -1, stdout: '', error: 'timeout' });
          // Un error sin código de salida (desbordamiento, permisos…) no se confunde con un código de Git.
          resolve({ code: typeof e.code === 'number' ? e.code : -1, stdout: stdout ?? '', diagnostic });
        },
      );
    });
}

/** Quita usuario y credenciales de una URL de remoto; las rutas locales se conservan. */
export function remoteLocation(url: string): string {
  const scp = /^[^@\s/]+@([^:\s]+):/.exec(url);
  if (scp?.[1]) return scp[1];
  try {
    const u = new URL(url);
    if (u.protocol === 'file:') return u.pathname;
    return u.host;
  } catch {
    return url.replace(/\/\/[^@/]*@/, '//');
  }
}

const CONFLICT = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU']);

/**
 * Interpreta `status --porcelain=v1 -z`. En un renombrado o una copia (R o C en el índice o en el árbol de trabajo),
 * el registro va seguido de la ruta de origen en un campo propio, que no es otra entrada.
 */
export function parseStatus(porcelainZ: string): { tree: GitTreeState; changed: number } {
  const fields = porcelainZ.split('\0');
  let changed = 0;
  let conflicts = false;
  for (let i = 0; i < fields.length; i++) {
    const e = fields[i] ?? '';
    if (e.length < 3) continue;
    const xy = e.slice(0, 2);
    changed++;
    if (CONFLICT.has(xy)) conflicts = true;
    if (/[RC]/.test(xy)) i++;
  }
  if (changed === 0) return { tree: 'limpio', changed: 0 };
  return { tree: conflicts ? 'conflictos' : 'modificado', changed };
}

/**
 * Nombres de los controladores de filtro configurados (`filter.<nombre>.<clave>`, en cualquier ámbito e
 * inclusiones). El nombre puede contener puntos. Leer la configuración no ejecuta nada.
 */
export function filterDrivers(configNames: string): string[] {
  const names = new Set<string>();
  // Claves exactas de `config -z --name-only`. Sin expresiones con «.»: no coincide con \r ni con U+2028/U+2029, que
  // son válidos en una subsección (revisión GIT-07, rondas tercera y cuarta). La sección no distingue mayúsculas.
  for (const key of configNames.split('\0')) {
    if (key.slice(0, 7).toLowerCase() !== 'filter.') continue;
    const last = key.lastIndexOf('.');
    if (last >= 7) names.add(key.slice(7, last));
  }
  return [...names];
}

/**
 * Nombre que `-c` no puede anular con seguridad: vacío, con «=» (separa clave y valor), con caracteres de control, con
 * separadores de línea o de párrafo, o con U+FFFD. Node sustituye por U+FFFD los bytes que no son UTF-8 válido, así
 * que ese nombre ya no es el que Git compararía. Ante uno así, el estado no se consulta (fallo en cerrado).
 */
export function unsafeFilterName(name: string): boolean {
  return name === '' || /[=\p{Cc}\p{Zl}\p{Zp}\uFFFD]/u.test(name);
}

/** Opciones `-c` que anulan esos controladores solo para la orden siguiente. */
export function neutralizeFilters(names: readonly string[]): string[] {
  return names.flatMap((n) => [
    '-c',
    `filter.${n}.process=`,
    '-c',
    `filter.${n}.clean=`,
    '-c',
    `filter.${n}.smudge=`,
    '-c',
    `filter.${n}.required=false`,
  ]);
}

export class GitService {
  readonly #run: GitRunner;
  readonly #detector: SecretDetector;

  constructor(run: GitRunner, detector: SecretDetector) {
    this.#run = run;
    this.#detector = detector;
  }

  async detect(dir: string): Promise<GitInfo> {
    const top = await this.#run(['-C', dir, 'rev-parse', '--show-toplevel']);
    if (top.error === 'enoent') return { kind: 'no_disponible', reason: 'git_no_instalado' };
    if (top.error === 'timeout') return { kind: 'no_disponible', reason: 'tiempo_agotado' };
    if (top.code !== 0) return { kind: 'sin_repositorio' };
    const root = top.stdout.trim().replace(/\//g, '\\');

    // Código 1: ninguna clave coincide. Cualquier otro error impide garantizar el control: no se consulta el estado.
    const filters = await this.#run([
      '-C',
      dir,
      'config',
      '-z',
      '--name-only',
      '--includes',
      '--get-regexp',
      '^filter\\.',
    ]);
    if (filters.error === 'timeout') return { kind: 'no_disponible', reason: 'tiempo_agotado' };
    if (filters.code !== 0 && filters.code !== 1) return { kind: 'no_disponible', reason: 'error' };
    const drivers = filterDrivers(filters.stdout);
    // Un nombre que `-c` no puede anular con seguridad dejaría que `status` ejecutara el filtro: se falla en cerrado.
    if (drivers.some(unsafeFilterName)) return { kind: 'no_disponible', reason: 'error' };
    const noFilters = neutralizeFilters(drivers);

    const [branch, head, remotes, status, worktrees] = await Promise.all([
      this.#run(['-C', dir, 'symbolic-ref', '--quiet', '--short', 'HEAD']),
      this.#run(['-C', dir, 'rev-parse', '--verify', '--quiet', 'HEAD']),
      this.#run(['-C', dir, 'remote', '-v']),
      this.#run([
        '-C',
        dir,
        ...noFilters,
        'status',
        '--porcelain=v1',
        '-z',
        '--untracked-files=normal',
        '--ignore-submodules=all',
      ]),
      this.#run(['-C', dir, 'worktree', 'list', '--porcelain']),
    ]);
    if ([branch, head, remotes, status, worktrees].some((r) => r.error === 'timeout'))
      return { kind: 'no_disponible', reason: 'tiempo_agotado' };
    if (status.code !== 0) return { kind: 'no_disponible', reason: 'error' };

    const seen = new Map<string, GitRemote>();
    for (const line of remotes.stdout.split(/\r?\n/)) {
      const m = /^(\S+)\s+(\S+)\s+\((?:fetch|push)\)$/.exec(line.trim());
      if (m?.[1] && m[2] && !seen.has(m[1]))
        seen.set(m[1], { name: m[1], location: this.#detector.redact(remoteLocation(m[2])).text });
    }
    const st = parseStatus(status.stdout);
    return {
      kind: 'repositorio',
      root,
      // Texto del proyecto: se redacta un formato de secreto reconocible antes de que salga de main (revisión, 6).
      branch: branch.code === 0 ? this.#detector.redact(branch.stdout.trim()).text || null : null,
      head: head.code === 0 ? head.stdout.trim() || null : null,
      remotes: [...seen.values()],
      tree: st.tree,
      changedFiles: st.changed,
      worktrees: worktrees.code === 0 ? (worktrees.stdout.match(/^worktree /gm) ?? []).length : 0,
    };
  }
}
