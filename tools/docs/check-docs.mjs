#!/usr/bin/env node
// Integridad documental: REQUIREMENTS.md v1.1 y las cuatro referencias de diseño no cambian (RN-030; versiones
// públicas de REQUIREMENTS §2.4, SC-06),
// y los documentos rectores existen.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const PROTECTED = {
  'docs/REQUIREMENTS.md': '70BE41912BD6493AC88073B2875DBEE5C1D87A4203E0B045100EF990B076D51A',
  'docs/index.html': '37DD2E3C054BD92F94747E215E7B17B81B5BE1559DF5EA3170C32B250845C1DB',
  'docs/neural-map.js': '02AB0B1DFBE1E2C94B93E86A386BC73791493D446CBBB3DD34A97AB7B36AE24C',
  'docs/studio.css': 'BBE55F1AC0FE00B3A9571C0F028E6E01F87EFEBE2D8DFD28E74D7A3CB401485C',
  'docs/NOETRA_Prompt_de_arranque': '2336DD87E018CCC44E1343E6DD78A47A8E75E7C6D5B8CB32520C920135994748',
};
const GOVERNING = [
  'docs/ARCHITECTURE.md',
  'docs/DOMAIN_MODEL.md',
  'docs/SECURITY.md',
  'docs/DESIGN_SYSTEM.md',
  'docs/DEVELOPMENT_STANDARDS.md',
  'AGENTS.md',
  'CLAUDE.md',
];

const errors = [];
for (const [file, expected] of Object.entries(PROTECTED)) {
  if (!existsSync(file)) {
    errors.push(`${file}: no existe`);
    continue;
  }
  const actual = createHash('sha256').update(readFileSync(file)).digest('hex').toUpperCase();
  if (actual !== expected) errors.push(`${file}: SHA-256 ${actual} distinto del aprobado`);
}
for (const file of GOVERNING) if (!existsSync(file)) errors.push(`${file}: no existe`);

if (errors.length > 0) {
  console.error('docs:check: integridad documental comprometida');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`docs:check: correcto (${Object.keys(PROTECTED).length} archivos protegidos, ${GOVERNING.length} rectores)`);
