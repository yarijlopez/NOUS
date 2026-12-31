import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultProtectedLocations, isWithin, PathGuard, pathKey } from './path-guard';

let root: string;
let project: string;
let symlinkSupported = false;
const guard = new PathGuard({
  protectedRoots: ['C:\\Windows', 'C:\\Program Files'],
  protectedExact: ['C:\\Users\\alguien'],
});

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'nous-pathguard-'));
  project = join(root, 'Proyecto Á con espacios');
  mkdirSync(project);
  writeFileSync(join(root, 'archivo.txt'), 'x');
  symlinkSync(project, join(root, 'enlace-junction'), 'junction');
  try {
    symlinkSync(project, join(root, 'enlace-simbolico'), 'dir');
    symlinkSupported = true;
  } catch {
    symlinkSupported = false; // Sin modo de desarrollador ni privilegios: Windows no permite symlinks de usuario.
  }
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('PathGuard', () => {
  it('[RF-PROJ-002] mayúsculas y barra final distintas resuelven al mismo proyecto', async () => {
    const a = await guard.canonicalDirectory(project);
    const b = await guard.canonicalDirectory(`${project.toUpperCase()}\\`);
    const c = await guard.canonicalDirectory(project.toLowerCase());
    expect(a.ok && b.ok && c.ok).toBe(true);
    if (a.ok && b.ok && c.ok) {
      expect(b.value.key).toBe(a.value.key);
      expect(c.value.canonical).toBe(a.value.canonical);
      expect(b.value.canonical).toBe(a.value.canonical);
      expect(a.value.baseName).toBe('Proyecto Á con espacios');
    }
  });

  it('[RF-PROJ-002] una junction se resuelve a su destino', async () => {
    const viaJunction = await guard.canonicalDirectory(join(root, 'enlace-junction'));
    const direct = await guard.canonicalDirectory(project);
    expect(viaJunction.ok && direct.ok && viaJunction.value.key === direct.value.key).toBe(true);
  });

  it('[RF-PROJ-002] un enlace simbólico se resuelve a su destino (si Windows permite crearlo)', async () => {
    if (!symlinkSupported) return; // La junction anterior cubre la resolución de enlaces sin privilegios.
    const viaLink = await guard.canonicalDirectory(join(root, 'enlace-simbolico'));
    const direct = await guard.canonicalDirectory(project);
    expect(viaLink.ok && direct.ok && viaLink.value.key === direct.value.key).toBe(true);
  });

  it('[RF-PROJ-002] [RNF-PORT-003] admite rutas de más de 260 caracteres', async () => {
    let deep = project;
    while (deep.length < 300) deep = join(deep, 'subcarpeta con ñ y espacios');
    mkdirSync(deep, { recursive: true });
    const r = await guard.canonicalDirectory(deep);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.canonical.length).toBeGreaterThan(260);
    expect(r.ok && r.value.canonical.startsWith('\\\\?\\')).toBe(false);
  });

  it('[RF-PROJ-002] rechaza rutas relativas, de red, con caracteres no válidos, inexistentes y archivos', async () => {
    expect(await guard.canonicalDirectory('relativa\\carpeta')).toEqual({
      ok: false,
      problem: 'no_absoluta',
    });
    expect(await guard.canonicalDirectory('')).toEqual({ ok: false, problem: 'no_absoluta' });
    expect(await guard.canonicalDirectory('\\\\servidor\\recurso')).toEqual({
      ok: false,
      problem: 'ruta_de_red',
    });
    expect(await guard.canonicalDirectory('C:\\a<b')).toEqual({
      ok: false,
      problem: 'caracteres_no_validos',
    });
    expect(await guard.canonicalDirectory(join(root, 'no-existe'))).toEqual({
      ok: false,
      problem: 'no_existe',
    });
    expect(await guard.canonicalDirectory(join(root, 'archivo.txt'))).toEqual({
      ok: false,
      problem: 'no_es_carpeta',
    });
  });

  it('[RF-PROJ-002] rechaza ubicaciones protegidas: raíz de unidad, sistema y perfil completo', () => {
    expect(guard.isProtected('C:\\')).toBe(true);
    expect(guard.isProtected('C:\\Windows\\System32')).toBe(true);
    expect(guard.isProtected('c:\\program files\\algo')).toBe(true);
    expect(guard.isProtected('C:\\Users\\alguien')).toBe(true);
    expect(guard.isProtected('C:\\Users\\alguien\\proyectos\\demo')).toBe(false);
    const defaults = defaultProtectedLocations({
      SystemRoot: 'C:\\Windows',
      LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local',
      USERPROFILE: 'C:\\Users\\u',
      SystemDrive: 'C:',
    });
    expect(new PathGuard(defaults).isProtected('C:\\Users\\u\\AppData\\Local\\NOUS\\entornos\\dev')).toBe(
      true,
    );
  });

  it('[RF-PROJ-002] NTFS no normaliza Unicode: la forma NFD de un nombre es otra carpeta', async () => {
    expect(await guard.canonicalDirectory(project.normalize('NFD'))).toEqual({
      ok: false,
      problem: 'no_existe',
    });
  });

  it('[RF-PROJ-002] isWithin compara sin distinguir mayúsculas y sin confundir prefijos', () => {
    expect(isWithin('C:\\Dev\\Proyecto', 'c:\\dev\\proyecto\\src')).toBe(true);
    expect(isWithin('C:\\Dev\\Proyecto', 'C:\\Dev\\Proyecto2')).toBe(false);
    expect(pathKey('C:\\Dev\\Á')).toBe(pathKey('c:\\dev\\á'));
  });
});
