// Esquema local `nous://app/` (ARCHITECTURE §12.2). Resolución de rutas sin salida del directorio del renderer.
import { extname, normalize, resolve, sep } from 'node:path';

export const APP_SCHEME = 'nous';
export const APP_ORIGIN = 'nous://app';

const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
};

/** Devuelve la ruta del archivo pedido o null si la URL no es de NOUS o sale de `rendererDir`. */
export function resolveAppPath(rendererDir: string, requestUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return null;
  }
  if (url.protocol !== `${APP_SCHEME}:` || url.host !== 'app') return null;
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;
  const relativePath = pathname === '/' || pathname === '' ? 'index.html' : pathname.replace(/^\/+/, '');
  const root = resolve(rendererDir);
  const target = resolve(root, normalize(relativePath));
  return target.startsWith(root + sep) ? target : null;
}

export function mimeTypeOf(file: string): string | null {
  return MIME[extname(file).toLowerCase()] ?? null;
}
