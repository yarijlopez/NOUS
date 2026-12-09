// Política de seguridad de contenido (SECURITY.md; ARCHITECTURE §19). Producción sin `unsafe-*`.
// En desarrollo se admite solo el servidor de Vite en loopback, los estilos que inyecta y, por su hash,
// los scripts inline de su index.html (preámbulo de React Refresh). Nunca `unsafe-eval` ni `unsafe-inline` en scripts.
import { createHash } from 'node:crypto';

const PRODUCTION = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'none'",
  "media-src 'none'",
  "manifest-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
];

const LOOPBACK = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d{2,5}$/;

const SHA256_B64 = /^[A-Za-z0-9+/]{43}=$/;

/** Hashes SHA-256 de los scripts inline (sin `src`) de un documento HTML. */
export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = [];
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    const body = m[1] ?? '';
    if (body.length > 0) hashes.push(createHash('sha256').update(body, 'utf8').digest('base64'));
  }
  return hashes;
}

export function buildCsp(
  mode: 'production' | 'development',
  devOrigin?: string,
  devScriptHashes: readonly string[] = [],
): string {
  if (mode === 'production') return PRODUCTION.join('; ');
  if (!devOrigin || !LOOPBACK.test(devOrigin)) {
    throw new Error('La CSP de desarrollo solo admite un servidor en loopback');
  }
  if (!devScriptHashes.every((h) => SHA256_B64.test(h))) throw new Error('Hash de script no válido');
  const ws = devOrigin.replace(/^http:/, 'ws:');
  const hashes = devScriptHashes.map((h) => ` 'sha256-${h}'`).join('');
  return PRODUCTION.map((d) => {
    if (d.startsWith('script-src')) return `script-src 'self'${hashes}`;
    if (d.startsWith('style-src')) return `style-src 'self' 'unsafe-inline'`;
    if (d.startsWith('connect-src')) return `connect-src 'self' ${ws}`;
    return d;
  }).join('; ');
}
