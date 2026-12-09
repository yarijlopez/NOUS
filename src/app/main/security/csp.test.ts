import { describe, expect, it } from 'vitest';
import { buildCsp, inlineScriptHashes } from './csp';

describe('buildCsp', () => {
  it('[RNF-SEC-001] la CSP de producción no permite eval, inline ni orígenes remotos', () => {
    const csp = buildCsp('production');
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/unsafe-(inline|eval)|https?:|\*/);
  });

  it('[RF-SENTINEL-020] la CSP de desarrollo solo admite loopback y nunca unsafe-eval en scripts', () => {
    const csp = buildCsp('development', 'http://localhost:5173');
    expect(csp).toContain("connect-src 'self' ws://localhost:5173");
    expect(csp).not.toContain('unsafe-eval');
    expect(() => buildCsp('development', 'http://example.com:80')).toThrow();
    expect(() => buildCsp('development')).toThrow();
  });

  it('[RNF-SEC-001] en desarrollo admite scripts inline solo por su hash SHA-256', () => {
    const html =
      '<script type="module">window.a = 1;</script><script type="module" src="/@vite/client"></script>';
    const hashes = inlineScriptHashes(html);
    expect(hashes).toHaveLength(1);
    const csp = buildCsp('development', 'http://localhost:5173', hashes);
    expect(csp).toContain(`script-src 'self' 'sha256-${hashes[0]}'`);
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    expect(() => buildCsp('development', 'http://localhost:5173', ["x' 'unsafe-inline"])).toThrow();
    expect(buildCsp('production')).not.toContain('sha256-');
  });
});
