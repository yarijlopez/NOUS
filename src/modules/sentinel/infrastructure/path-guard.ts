// PathGuard (ARCHITECTURE §19.2; SECURITY; RF-PROJ-002; RNF-PORT-003).
// Resuelve rutas a su forma canónica con `fs.realpath.native` (enlaces simbólicos, junctions y mayúsculas reales),
// compara sin distinguir mayúsculas, admite espacios, Unicode y rutas largas, y rechaza ubicaciones protegidas.
// No escribe nada: solo lee metadatos del sistema de archivos.
import { realpath as realpathCallback } from 'node:fs';
import { stat } from 'node:fs/promises';
import { win32 } from 'node:path';
import { promisify } from 'node:util';

/** `realpath.native` usa GetFinalPathNameByHandle: resuelve enlaces, junctions y mayúsculas reales. */
const realpathNative = promisify(realpathCallback.native);

export type PathProblem =
  | 'no_absoluta'
  | 'caracteres_no_validos'
  | 'demasiado_larga'
  | 'ruta_de_red'
  | 'no_existe'
  | 'no_es_carpeta'
  | 'sin_acceso'
  | 'ruta_protegida';

export interface CanonicalPath {
  /** Ruta real en disco, con sus mayúsculas reales y sin prefijo `\\?\`. */
  readonly canonical: string;
  /** Clave de identidad: la ruta canónica en minúsculas (Windows no distingue mayúsculas). */
  readonly key: string;
  /** Nombre de la carpeta, para el nombre inicial del proyecto. */
  readonly baseName: string;
}

export type CanonicalResult =
  | { readonly ok: true; readonly value: CanonicalPath }
  | { readonly ok: false; readonly problem: PathProblem };

const MAX_PATH_CHARS = 32_000;
// Caracteres que Windows no admite en rutas (salvo el `:` de la unidad) y de control.
const INVALID_CHARS = /[<>"|?*]/;
const hasInvalid = (s: string): boolean =>
  INVALID_CHARS.test(s) || [...s].some((c) => c.charCodeAt(0) < 0x20);

/** Sin normalización Unicode: NTFS distingue NFC de NFD, así que serían carpetas distintas. */
export const pathKey = (p: string): string => p.toLowerCase();

function stripLongPrefix(p: string): string {
  if (p.startsWith('\\\\?\\UNC\\')) return `\\\\${p.slice(8)}`;
  if (p.startsWith('\\\\?\\')) return p.slice(4);
  return p;
}

/** ¿Está `candidate` dentro de `root` (o es la misma)? Ambas deben ser canónicas. */
export function isWithin(root: string, candidate: string): boolean {
  const r = pathKey(win32.resolve(root));
  const c = pathKey(win32.resolve(candidate));
  if (c === r) return true;
  return c.startsWith(r.endsWith('\\') ? r : `${r}\\`);
}

export interface PathGuardOptions {
  /** Raíces que no pueden registrarse como proyecto ni contenerlo (Windows, Program Files, datos de NOUS…). */
  readonly protectedRoots: readonly string[];
  /** Carpetas que no pueden ser proyecto aunque sí contenerlo (raíz de unidad, perfil de la usuaria). */
  readonly protectedExact: readonly string[];
}

export function defaultProtectedLocations(
  env: Readonly<Record<string, string | undefined>>,
): PathGuardOptions {
  const roots = [env['SystemRoot'], env['ProgramFiles'], env['ProgramFiles(x86)'], env['ProgramData']]
    .concat(env['LOCALAPPDATA'] ? [win32.join(env['LOCALAPPDATA'], 'NOUS')] : [])
    .filter((v): v is string => typeof v === 'string' && win32.isAbsolute(v));
  const exact = [env['USERPROFILE'], env['SystemDrive'] ? `${env['SystemDrive']}\\` : undefined].filter(
    (v): v is string => typeof v === 'string' && win32.isAbsolute(v),
  );
  return { protectedRoots: roots, protectedExact: exact };
}

const SOURCE =
  /\.(?:[cm]?[jt]sx?|css|scss|less|html?|vue|svelte|json|mdx?|txt|rst|csv|xml|ya?ml|toml|sql|py|rb|java|kt|cs|cpp|hpp|c|h|go|rs|php|swift|dart|scala|lua|r|ex|zig)$/i;
// Los corchetes, los paréntesis y el dólar son las rutas dinámicas de Next.js, SvelteKit, Expo o Remix. Un nombre
// protegido lo sigue siendo entre ellos: (secrets), [...credentials] o $secrets.
const SEGMENT = /^[\p{Script=Latin}\d_@+$([-][\p{Script=Latin}\d_@+$()[\]. -]*$/u;
const PRIVATE =
  /^id_|^[$([.]*(?:node_modules|secrets?|credentials?|private[_-]?key|psreadline|microsoft\.powershell_profile|consolehost_history)[)\]]*(?:\.|$)/i;
// También nombran carpetas y código corrientes: solo se protegen los archivos de datos, ajustes o instrucciones que se
// llaman así o están dentro (auth.json, AGENTS.md, agents/revisor.md, claude/settings.json…).
const SHARED = /^[$([.]*(?:auth|profile|agents|claude|codex)[)\]]*(?:\.|$)/i;
const DATA = /\.(?:json|mdx?|txt|rst|csv|xml|ya?ml|toml)$/i;
const RESERVED = /^(?:con|prn|aux|nul|com\d|lpt\d)(?: *\.|$)/i;

export class PathGuard {
  readonly #opts: PathGuardOptions;

  constructor(opts: PathGuardOptions) {
    this.#opts = opts;
  }

  /** RF-PROJ-010. La vista y el lector comparten la misma lista de rutas relativas elegibles. */
  static isReviewPath(name: string): boolean {
    return (
      name.length <= 240 &&
      SOURCE.test(name) &&
      !PathGuard.checkSyntax('C:\\' + name) &&
      name
        .split('/')
        .every(
          (part) =>
            SEGMENT.test(part) &&
            part.normalize('NFKC') === part &&
            !/[ .]$/.test(part) &&
            !RESERVED.test(part) &&
            !PRIVATE.test(part) &&
            !(SHARED.test(part) && DATA.test(name)),
        )
    );
  }

  /** Comprobaciones sintácticas, sin tocar el disco. */
  static checkSyntax(input: string): PathProblem | null {
    if (input.length === 0 || input.length > MAX_PATH_CHARS)
      return input.length === 0 ? 'no_absoluta' : 'demasiado_larga';
    const body = stripLongPrefix(input);
    if (body.startsWith('\\\\')) return 'ruta_de_red';
    if (!/^[a-zA-Z]:[\\/]/.test(body) || !win32.isAbsolute(body)) return 'no_absoluta';
    if (hasInvalid(body.slice(2))) return 'caracteres_no_validos';
    return null;
  }

  isProtected(canonical: string): boolean {
    const key = pathKey(canonical.replace(/\\+$/, '') || canonical);
    if (/^[a-z]:\\?$/.test(key)) return true;
    for (const exact of this.#opts.protectedExact)
      if (pathKey(win32.resolve(exact)).replace(/\\+$/, '') === key.replace(/\\+$/, '')) return true;
    for (const root of this.#opts.protectedRoots) if (isWithin(root, canonical)) return true;
    return false;
  }

  /** Resuelve una carpeta existente a su forma canónica. */
  async canonicalDirectory(input: string): Promise<CanonicalResult> {
    const syntax = PathGuard.checkSyntax(input);
    if (syntax) return { ok: false, problem: syntax };
    const resolved = win32.resolve(stripLongPrefix(input));
    let real: string;
    try {
      real = stripLongPrefix(await realpathNative(resolved));
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      return { ok: false, problem: code === 'EACCES' || code === 'EPERM' ? 'sin_acceso' : 'no_existe' };
    }
    if (real.startsWith('\\\\')) return { ok: false, problem: 'ruta_de_red' };
    try {
      if (!(await stat(real)).isDirectory()) return { ok: false, problem: 'no_es_carpeta' };
    } catch {
      return { ok: false, problem: 'sin_acceso' };
    }
    if (this.isProtected(real)) return { ok: false, problem: 'ruta_protegida' };
    return {
      ok: true,
      value: { canonical: real, key: pathKey(real), baseName: win32.basename(real) || real },
    };
  }
}
