#!/usr/bin/env node
// Herramienta de Skills de desarrollo de NOUS (tipo A, RF-SKILLS-015).
// Fuente única: .agents/skills/. Réplica generada: .claude/skills/. Integridad: skills.lock.json.
// Uso: node tools/skills/skills.mjs <sync|check|lock>
//   sync  → valida la fuente, regenera la réplica y el lockfile.
//   lock  → valida la fuente y regenera solo el lockfile.
//   check → valida la fuente y comprueba lockfile y réplica sin escribir nada (para CI).
// Solo usa módulos de Node; no tiene dependencias.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE = join(ROOT, '.agents', 'skills');
const REPLICA = join(ROOT, '.claude', 'skills');
const LOCK = join(ROOT, 'skills.lock.json');

/** Las once Skills aprobadas en DEVELOPMENT_STANDARDS sección 9.2. */
const EXPECTED = [
  'nous-architecture',
  'nous-electron-security',
  'nous-security-secrets',
  'nous-testing',
  'nous-data',
  'nous-orchestration',
  'nous-terminal',
  'nous-arctic-glass',
  'nous-cortex',
  'nous-metis-acp',
  'nous-evolution',
];
const REQUIRED_SECTIONS = [
  '## Carga progresiva',
  '## Procedimiento',
  '## Restricciones',
  '## Comprobaciones',
  '## Criterios de aceptación',
  '## Errores frecuentes',
];
const ALLOWED_KEYS = new Set(['name', 'description', 'metadata', 'license', 'compatibility']);
// Campos que conceden permisos, ejecutan código o cambian el modelo: prohibidos en las Skills de NOUS.
const FORBIDDEN_KEYS = new Set([
  'allowed-tools',
  'hooks',
  'shell',
  'model',
  'agent',
  'context',
  'disable-model-invocation',
]);
const FORBIDDEN_TEXT = [
  /dangerously-skip-permissions/i,
  /bypassPermissions/i,
  /--yolo\b/i,
  /allowed-tools/i,
  /enableAllProjectMcpServers/i,
  /approval_policy\s*=\s*"?never/i,
];
const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_LINES = 500;

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

/** Analiza el subconjunto de YAML usado: claves de primer nivel con cadenas y un mapa `metadata` de un nivel. */
function parseFrontmatter(text, file, errors) {
  if (!text.startsWith('---\n')) {
    errors.push(`${file}: falta el bloque de metadatos inicial (---)`);
    return null;
  }
  const end = text.indexOf('\n---\n', 4);
  if (end < 0) {
    errors.push(`${file}: bloque de metadatos sin cerrar`);
    return null;
  }
  const data = {};
  let current = null;
  for (const raw of text.slice(4, end).split('\n')) {
    if (!raw.trim()) continue;
    const nested = /^ {2}([A-Za-z0-9_-]+):\s*(.*)$/.exec(raw);
    const top = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(raw);
    const unquote = (v) => (/^".*"$/.test(v) ? v.slice(1, -1) : v);
    if (nested && current) {
      data[current][nested[1]] = unquote(nested[2].trim());
    } else if (top) {
      const [, key, value] = top;
      if (value === '') {
        data[key] = {};
        current = key;
      } else {
        data[key] = unquote(value.trim());
        current = null;
      }
    } else {
      errors.push(`${file}: línea de metadatos no reconocida: ${raw}`);
    }
  }
  return { data, body: text.slice(end + 5) };
}

function validateSource() {
  const errors = [];
  if (!existsSync(SOURCE)) return { errors: [`No existe la fuente ${relative(ROOT, SOURCE)}`], skills: [] };
  const dirs = readdirSync(SOURCE)
    .filter((d) => statSync(join(SOURCE, d)).isDirectory())
    .sort();
  const missing = EXPECTED.filter((n) => !dirs.includes(n));
  const extra = dirs.filter((n) => !EXPECTED.includes(n));
  if (missing.length) errors.push(`Faltan Skills: ${missing.join(', ')}`);
  if (extra.length) errors.push(`Skills no aprobadas en la fuente: ${extra.join(', ')}`);

  const skills = [];
  const seenNames = new Map();
  const seenDescriptions = new Map();
  for (const dir of dirs) {
    const skillFile = join(SOURCE, dir, 'SKILL.md');
    const rel = relative(ROOT, skillFile).split(sep).join('/');
    if (!existsSync(skillFile)) {
      errors.push(`${rel}: no existe`);
      continue;
    }
    const text = readFileSync(skillFile, 'utf8');
    if (text.includes('\r')) errors.push(`${rel}: usa finales de línea CRLF; se exige LF`);
    const parsed = parseFrontmatter(text.replace(/\r\n/g, '\n'), rel, errors);
    if (!parsed) continue;
    const { data, body } = parsed;
    for (const key of Object.keys(data)) {
      if (FORBIDDEN_KEYS.has(key))
        errors.push(`${rel}: campo prohibido "${key}" (concede permisos o altera la ejecución)`);
      else if (!ALLOWED_KEYS.has(key)) errors.push(`${rel}: campo no admitido "${key}"`);
    }
    const name = data.name;
    if (typeof name !== 'string' || !NAME_RE.test(name) || name.length > 64)
      errors.push(`${rel}: "name" inválido (minúsculas, cifras y guiones; máximo 64)`);
    else if (name !== dir) errors.push(`${rel}: "name" (${name}) no coincide con la carpeta (${dir})`);
    const description = data.description;
    if (typeof description !== 'string' || description.trim().length < 40)
      errors.push(`${rel}: "description" vacía o demasiado corta`);
    else if (description.length > 1024)
      errors.push(`${rel}: "description" supera 1024 caracteres (${description.length})`);
    const meta = data.metadata;
    if (!meta || typeof meta !== 'object') errors.push(`${rel}: falta "metadata"`);
    else {
      if (!/^\d+\.\d+\.\d+$/.test(meta.version ?? ''))
        errors.push(`${rel}: metadata.version debe ser semántica (x.y.z)`);
      if (meta.tipo !== 'A') errors.push(`${rel}: metadata.tipo debe ser "A" (Skill de desarrollo)`);
      if (meta.proyecto !== 'NOUS') errors.push(`${rel}: metadata.proyecto debe ser "NOUS"`);
    }
    if (!body.includes(`# ${dir}`)) errors.push(`${rel}: falta el título "# ${dir}"`);
    for (const section of REQUIRED_SECTIONS)
      if (!body.includes(`\n${section}\n`)) errors.push(`${rel}: falta la sección "${section}"`);
    const lines = text.split('\n').length;
    if (lines > MAX_LINES) errors.push(`${rel}: ${lines} líneas; el máximo recomendado es ${MAX_LINES}`);
    for (const re of FORBIDDEN_TEXT)
      if (re.test(text)) errors.push(`${rel}: contiene texto prohibido (${re})`);
    for (const [, doc] of text.matchAll(/`((?:docs\/)?[A-Z_]+\.md)`/g)) {
      const target =
        doc.startsWith('docs/') || doc === 'AGENTS.md' || doc === 'CLAUDE.md' ? doc : `docs/${doc}`;
      if (!existsSync(join(ROOT, target)))
        errors.push(`${rel}: referencia a un documento inexistente (${doc})`);
    }
    if (typeof name === 'string') {
      if (seenNames.has(name)) errors.push(`${rel}: nombre duplicado con ${seenNames.get(name)}`);
      seenNames.set(name, rel);
    }
    if (typeof description === 'string') {
      const key = description.trim().toLowerCase();
      if (seenDescriptions.has(key))
        errors.push(`${rel}: descripción duplicada con ${seenDescriptions.get(key)}`);
      seenDescriptions.set(key, rel);
    }
    const files = {};
    for (const f of listFiles(join(SOURCE, dir)))
      files[relative(join(SOURCE, dir), f).split(sep).join('/')] = sha256(readFileSync(f));
    const tree = sha256(
      Object.entries(files)
        .map(([p, h]) => `${p}\0${h}\n`)
        .join(''),
    );
    skills.push({ name: dir, version: meta?.version ?? '0.0.0', files, tree });
  }
  return { errors, skills };
}

function buildLock(skills) {
  const lock = {
    lockfileVersion: 1,
    generator: 'tools/skills/skills.mjs',
    source: '.agents/skills',
    replica: '.claude/skills',
    skills: {},
  };
  for (const s of skills) {
    lock.skills[s.name] = {
      version: s.version,
      tipo: 'A',
      procedencia: 'NOUS (propia)',
      tree: s.tree,
      files: s.files,
    };
  }
  return `${JSON.stringify(lock, null, 2)}\n`;
}

function compareReplica(skills) {
  const problems = [];
  for (const s of skills) {
    for (const [file, hash] of Object.entries(s.files)) {
      const target = join(REPLICA, s.name, file);
      if (!existsSync(target)) problems.push(`Réplica sin ${s.name}/${file}`);
      else if (sha256(readFileSync(target)) !== hash) problems.push(`Réplica divergente: ${s.name}/${file}`);
    }
    const replicaDir = join(REPLICA, s.name);
    if (existsSync(replicaDir)) {
      for (const f of listFiles(replicaDir)) {
        const relFile = relative(replicaDir, f).split(sep).join('/');
        if (!(relFile in s.files))
          problems.push(`Réplica con un archivo que no está en la fuente: ${s.name}/${relFile}`);
      }
    }
  }
  if (existsSync(REPLICA)) {
    for (const d of readdirSync(REPLICA)) {
      if (d.startsWith('nous-') && !skills.some((s) => s.name === d))
        problems.push(`Réplica con una Skill que no está en la fuente: ${d}`);
    }
  }
  return problems;
}

function sync(skills) {
  mkdirSync(REPLICA, { recursive: true });
  for (const d of readdirSync(REPLICA)) {
    if (d.startsWith('nous-')) rmSync(join(REPLICA, d), { recursive: true, force: true });
  }
  for (const s of skills) {
    for (const file of Object.keys(s.files)) {
      const target = join(REPLICA, s.name, file);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, readFileSync(join(SOURCE, s.name, file)));
    }
  }
}

function main() {
  const command = process.argv[2];
  if (!['sync', 'check', 'lock'].includes(command)) {
    console.error('Uso: node tools/skills/skills.mjs <sync|check|lock>');
    process.exit(2);
  }
  const { errors, skills } = validateSource();
  if (errors.length) {
    console.error(`Validación de la fuente: ${errors.length} problema(s)`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const lockText = buildLock(skills);
  if (command === 'sync' || command === 'lock') {
    writeFileSync(LOCK, lockText);
    if (command === 'sync') sync(skills);
  }
  const problems = [];
  if (!existsSync(LOCK)) problems.push('No existe skills.lock.json');
  else if (readFileSync(LOCK, 'utf8').replace(/\r\n/g, '\n') !== lockText)
    problems.push('skills.lock.json no coincide con la fuente (ejecuta "npm run skills:sync")');
  problems.push(...compareReplica(skills));
  if (problems.length) {
    console.error(`Integridad: ${problems.length} problema(s)`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`Skills: ${skills.length} válidas; lockfile y réplica coinciden con la fuente (${command}).`);
}

main();
