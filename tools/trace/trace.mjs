#!/usr/bin/env node
// Trazabilidad de requisitos (RNF-QUAL-001; DEVELOPMENT_STANDARDS §4.1 y DOD-11). Lee las fichas de REQUIREMENTS.md por
// sus encabezados (sin cargar el documento en ningún contexto de agente) y busca `[ID]` en las pruebas.
// Uso: node tools/trace/trace.mjs [--entrega M0] [--json] [--estricto]
//   --estricto: termina con código 1 si algún requisito P1 verificable por prueba no tiene ninguna.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const delivery = opt('--entrega', 'M0');
const asJson = args.includes('--json');
const strict = args.includes('--estricto');

const TESTABLE = ['Unitaria', 'Integración', 'E2E'];
const HEADER = /^#### ((?:RF|RNF|RN)-[A-Z0-9-]+?) · (.+)$/;

function parseRequirements() {
  const lines = readFileSync(join(ROOT, 'docs', 'REQUIREMENTS.md'), 'utf8').split(/\r?\n/);
  const out = [];
  let cur = null;
  for (const line of lines) {
    const h = HEADER.exec(line);
    if (h) {
      cur = { id: h[1], title: h[2].trim(), priority: null, delivery: null, verification: [] };
      out.push(cur);
      continue;
    }
    if (!cur || !line.startsWith('- **Prioridad:**')) continue;
    const field = (name) => new RegExp(`\\*\\*${name}:\\*\\* ([^·]+)`).exec(line)?.[1]?.trim() ?? null;
    cur.priority = field('Prioridad');
    cur.delivery = field('Entrega');
    cur.verification = (field('Verificación') ?? '')
      .split(/,|\s+y\s+|\//)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return out;
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'out' || name.startsWith('.')) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else if (/\.(test|spec)\.(ts|tsx|mjs)$/.test(name)) acc.push(full);
  }
  return acc;
}

function scanTests() {
  const refs = new Map();
  for (const dir of ['src', 'tests', 'tools']) {
    for (const file of walk(join(ROOT, dir))) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\[((?:RF|RNF|RN)-[A-Z0-9-]+?)\]/g)) {
        const list = refs.get(m[1]) ?? new Set();
        list.add(relative(ROOT, file).replaceAll('\\', '/'));
        refs.set(m[1], list);
      }
    }
  }
  return refs;
}

const reqs = parseRequirements().filter((r) => r.delivery?.startsWith(delivery));
const refs = scanTests();
const rows = reqs.map((r) => ({
  ...r,
  testable: r.verification.some((v) => TESTABLE.includes(v)),
  tests: [...(refs.get(r.id) ?? [])].sort(),
}));
const missing = rows.filter((r) => r.priority === 'P1' && r.testable && r.tests.length === 0);

if (asJson) {
  process.stdout.write(
    `${JSON.stringify({ entrega: delivery, total: rows.length, sinPrueba: missing.map((r) => r.id), requisitos: rows }, null, 2)}\n`,
  );
} else {
  process.stdout.write(
    `Trazabilidad ${delivery}: ${rows.length} requisitos; ${rows.filter((r) => r.tests.length > 0).length} con prueba.\n`,
  );
  process.stdout.write(`P1 verificables por prueba sin ninguna: ${missing.length}\n`);
  for (const r of missing) process.stdout.write(`  - ${r.id} · ${r.title} (${r.verification.join(', ')})\n`);
}
if (strict && missing.length > 0) process.exitCode = 1;
