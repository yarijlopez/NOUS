#!/usr/bin/env node
// Escaneo local de secretos de alta confianza (RNF-SEC-002). No sustituye a Gitleaks en CI (DS-02):
// es la comprobación mínima que `npm run verify` puede ejecutar sin herramientas instaladas.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const PATTERNS = [
  ['clave privada', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/],
  ['clave de acceso de AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['token de GitHub', /\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{60,}\b/],
  ['clave de Anthropic', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['clave de OpenAI', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/],
  ['token de Slack', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['clave de Google', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['URL de PostgreSQL con contraseña', /\bpostgres(?:ql)?:\/\/[^:\s/@]+:[^@\s]+@/],
];
const SKIP = [/^node_modules\//, /^out\//, /^dist\//, /\.(png|jpe?g|ico|woff2?|ttf|exe|dll|node|zip)$/i];

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f && !SKIP.some((re) => re.test(f)));

const findings = [];
for (const file of files) {
  let text;
  try {
    if (statSync(file).size > 2_000_000) continue;
    text = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const [name, re] of PATTERNS) if (re.test(line)) findings.push(`${file}:${i + 1}: posible ${name}`);
  });
}

if (findings.length > 0) {
  console.error(`secrets:check: ${findings.length} posibles secretos (no se muestra su valor)`);
  for (const f of findings) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`secrets:check: correcto (${files.length} archivos revisados)`);
