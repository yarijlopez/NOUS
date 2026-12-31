#!/usr/bin/env node
// Verificador de dependencias de NOUS (ARCHITECTURE §11.1 a §11.4).
// Recorre las importaciones de src/ con el compilador de TypeScript, aplica la matriz de módulos y capas
// y detecta ciclos. Uso: node tools/arch/check-arch.mjs [--root <directorio>]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

const argRoot = process.argv.indexOf('--root');
const ROOT = resolve(argRoot > 0 ? process.argv[argRoot + 1] : '.');
const SRC = join(ROOT, 'src');

// Matriz de ARCHITECTURE §11.1: API pública que cada módulo puede importar.
const MODULE_DEPS = {
  core: ['nexus', 'cortex', 'memory', 'sentinel'],
  fusion: ['core'],
  council: ['core', 'memory'],
  nexus: ['sentinel'],
  cortex: ['memory', 'skills', 'sentinel'],
  memory: [],
  evolution: ['memory', 'cortex', 'skills'],
  skills: ['sentinel', 'nexus', 'memory'],
  terminal: ['sentinel'],
  sentinel: [],
};
const BUILTINS = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`)]);
const isBuiltin = (p) => BUILTINS.has(p) || p.startsWith('node:');
const pkgName = (s) => (s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0]);
const CORE_FORBIDDEN = new Set(['electron', 'pg', 'drizzle-orm', 'drizzle-kit', 'react', 'react-dom']);
const RENDERER_ALLOWED = new Set([
  'react',
  'react-dom',
  'motion',
  '@xterm/xterm',
  '@xterm/addon-fit',
  '@xterm/addon-search',
]);
// Fuentes empaquetadas (OFL-1.1, S-09): el renderer solo puede importar sus hojas CSS, nunca código.
const RENDERER_FONTS = new Set([
  '@fontsource-variable/inter',
  '@fontsource-variable/space-grotesk',
  '@fontsource-variable/jetbrains-mono',
]);

const toPosix = (p) => p.split(sep).join('/');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|mts|cts)$/.test(name) && !name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

function zoneOf(file) {
  const rel = toPosix(relative(ROOT, file));
  let m;
  if (rel.startsWith('src/shared/kernel/')) return { kind: 'kernel', rel };
  if ((m = /^src\/shared\/contracts\/([^/]+)\//.exec(rel))) return { kind: 'contracts', family: m[1], rel };
  if ((m = /^src\/modules\/([^/]+)\/public\.tsx?$/.exec(rel)))
    return { kind: 'module', module: m[1], layer: 'public', rel };
  if ((m = /^src\/modules\/([^/]+)\/([^/]+)\//.exec(rel)))
    return { kind: 'module', module: m[1], layer: m[2], rel };
  if (rel.startsWith('src/app/main/')) return { kind: 'main', rel };
  if (rel.startsWith('src/app/preload/')) return { kind: 'preload', rel };
  if (rel.startsWith('src/app/renderer/')) return { kind: 'renderer', rel };
  if ((m = /^src\/app\/hosts\/([^/]+)\//.exec(rel))) return { kind: 'host', host: m[1], rel };
  return { kind: 'other', rel };
}

function resolveRelative(from, spec) {
  const base = resolve(dirname(from), spec);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')];
  if (/\.js$/.test(base)) candidates.push(base.replace(/\.js$/, '.ts'), base.replace(/\.js$/, '.tsx'));
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

const isTest = (z) => /\.test\.tsx?$/.test(z.rel);

function checkBare(z, spec) {
  const pkg = pkgName(spec);
  if (isTest(z) && (pkg === 'vitest' || isBuiltin(spec))) return null;
  switch (z.kind) {
    case 'kernel':
      return 'shared/kernel no importa paquetes externos';
    case 'contracts':
      return pkg === 'zod' ? null : 'shared/contracts solo importa Zod';
    case 'module':
      if (z.layer === 'domain' || z.layer === 'application') {
        if (isBuiltin(spec) || CORE_FORBIDDEN.has(pkg)) return `${z.layer} no importa ${pkg} (RNF-MOD-001)`;
      }
      return null;
    case 'preload':
      return pkg === 'electron' ? null : 'el preload solo importa electron';
    case 'renderer':
      if (RENDERER_FONTS.has(pkg))
        return spec.endsWith('.css') ? null : `el renderer solo importa hojas CSS de ${pkg}`;
      return RENDERER_ALLOWED.has(pkg) ? null : `el renderer no importa ${pkg}`;
    case 'host':
      return pkg === 'pg' || pkg.startsWith('drizzle') ? 'los hosts no acceden a PostgreSQL' : null;
    default:
      return null;
  }
}

function checkInternal(a, b) {
  if (b.kind === 'other' || a.kind === 'other') return null;
  switch (a.kind) {
    case 'kernel':
      return b.kind === 'kernel' ? null : 'shared/kernel solo importa shared/kernel';
    case 'contracts':
      return b.kind === 'kernel' || b.kind === 'contracts' ? null : 'shared/contracts solo importa shared/*';
    case 'module': {
      if (b.kind === 'kernel' || b.kind === 'contracts') return null;
      if (b.kind !== 'module') return 'un módulo no importa código de app/';
      if (b.module === a.module) {
        if (a.layer === 'domain' && b.layer !== 'domain') return 'domain solo importa su propio dominio';
        if (a.layer === 'application' && !['domain', 'application'].includes(b.layer))
          return 'application no importa infraestructura';
        return null;
      }
      if (b.layer !== 'public')
        return `importa el interior de ${b.module}; use modules/${b.module}/public.ts`;
      const allowed = MODULE_DEPS[a.module] ?? [];
      return allowed.includes(b.module) ? null : `${a.module} no puede depender de ${b.module} (§11.1)`;
    }
    case 'main':
      return b.kind === 'renderer' || b.kind === 'preload'
        ? 'main no importa el renderer ni el preload'
        : null;
    case 'preload':
      if (b.kind === 'preload') return null;
      return b.kind === 'contracts' && b.family === 'ipc'
        ? null
        : 'el preload solo importa shared/contracts/ipc';
    case 'renderer':
      if (b.kind === 'renderer' || b.kind === 'kernel') return null;
      return b.kind === 'contracts' && b.family === 'ipc'
        ? null
        : 'el renderer solo importa shared/contracts/ipc y shared/kernel';
    case 'host': {
      if (b.kind === 'kernel' || b.kind === 'contracts' || (b.kind === 'host' && b.host === a.host))
        return null;
      if (b.kind === 'module') {
        if (b.module === 'sentinel' && b.layer === 'public') return null;
        if (a.host === 'advisor-host' && b.module === 'nexus' && b.layer === 'public') return null;
        if (a.host === 'agent-host' && b.module === 'nexus') return null;
        if (a.host === 'pty-host' && b.module === 'terminal' && b.layer !== 'domain') return null;
      }
      return `${a.host} no puede importar ${b.rel}`;
    }
    default:
      return null;
  }
}

const files = walk(SRC);
const graph = new Map();
const violations = [];
let importCount = 0;

for (const file of files) {
  const z = zoneOf(file);
  const info = ts.preProcessFile(readFileSync(file, 'utf8'), true, true);
  const edges = [];
  for (const { fileName: spec } of info.importedFiles) {
    importCount += 1;
    if (spec.startsWith('.')) {
      if (/\.(css|svg|png|woff2?)(\?.*)?$/.test(spec)) continue;
      const target = resolveRelative(file, spec);
      if (!target) {
        violations.push(`${z.rel}: no se resuelve "${spec}"`);
        continue;
      }
      edges.push(target);
      const msg = checkInternal(z, zoneOf(target));
      if (msg) violations.push(`${z.rel} -> ${toPosix(relative(ROOT, target))}: ${msg}`);
    } else {
      const msg = checkBare(z, spec);
      if (msg) violations.push(`${z.rel} -> ${spec}: ${msg}`);
    }
  }
  graph.set(file, edges);
}

// Detección de ciclos (DFS con colores) entre archivos de src/.
const color = new Map();
const stack = [];
const cycles = [];
function dfs(node) {
  color.set(node, 1);
  stack.push(node);
  for (const next of graph.get(node) ?? []) {
    if (color.get(next) === 1) {
      const cycle = stack.slice(stack.indexOf(next)).concat(next);
      cycles.push(cycle.map((f) => toPosix(relative(ROOT, f))).join(' -> '));
    } else if (!color.get(next) && graph.has(next)) dfs(next);
  }
  stack.pop();
  color.set(node, 2);
}
for (const f of graph.keys()) if (!color.get(f)) dfs(f);
for (const c of cycles) violations.push(`ciclo: ${c}`);

if (violations.length > 0) {
  console.error(`arch:check: ${violations.length} infracciones`);
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}
console.log(`arch:check: correcto (${files.length} archivos, ${importCount} importaciones, sin ciclos)`);
