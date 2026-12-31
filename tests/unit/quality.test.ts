// Comprobaciones estructurales de calidad y dependencias del repositorio.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..', '..');
const json = (file: string) => JSON.parse(readFileSync(join(ROOT, file), 'utf8')) as Record<string, unknown>;

describe('calidad del repositorio', () => {
  it('[RNF-SEC-004] todas las dependencias directas fijan una versión exacta y hay lockfile', () => {
    const pkg = json('package.json') as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    const loose = Object.entries(all).filter(([, v]) => !/^\d+\.\d+\.\d+$/.test(v));
    expect(loose).toEqual([]);
    const lock = json('package-lock.json') as {
      lockfileVersion: number;
      packages: Record<string, { version?: string }>;
    };
    expect(lock.lockfileVersion).toBeGreaterThanOrEqual(3);
    for (const [name, version] of Object.entries(all))
      expect(lock.packages[`node_modules/${name}`]?.version).toBe(version);
  });

  it('[RNF-MAINT-001] TypeScript en modo estricto con las comprobaciones adicionales del proyecto', () => {
    const base = json('tsconfig.base.json') as { compilerOptions: Record<string, unknown> };
    expect(base.compilerOptions).toMatchObject({
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
    });
  });

  it('[RNF-MOD-001] el verificador de arquitectura no encuentra ciclos ni importaciones prohibidas', () => {
    const out = execFileSync(process.execPath, [join(ROOT, 'tools', 'arch', 'check-arch.mjs')], {
      encoding: 'utf8',
    });
    expect(out).toMatch(/correcto .* sin ciclos/);
  });

  it('[RNF-TEST-001] la verificación encadena formato, lint, tipos, arquitectura, pruebas, Skills, secretos y documentos', () => {
    const scripts = (json('package.json') as { scripts: Record<string, string> }).scripts;
    const verify = scripts['verify'] ?? '';
    for (const step of [
      'format:check',
      'lint',
      'typecheck',
      'arch:check',
      'npm test',
      'skills:check',
      'secrets:check',
      'docs:check',
    ])
      expect(verify).toContain(step);
    expect(scripts['test:integration']).toBeDefined();
    expect(scripts['test:e2e']).toBeDefined();
  });
});
