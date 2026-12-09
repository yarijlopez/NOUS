import { describe, expect, it } from 'vitest';
import { join, resolve } from 'node:path';
import { mimeTypeOf, resolveAppPath } from './app-protocol';

const root = resolve('C:\\nous\\out\\renderer');

describe('resolveAppPath', () => {
  it('[RNF-SEC-001] sirve index.html y los recursos del renderer', () => {
    expect(resolveAppPath(root, 'nous://app/')).toBe(join(root, 'index.html'));
    expect(resolveAppPath(root, 'nous://app/assets/index-1.js')).toBe(join(root, 'assets', 'index-1.js'));
  });

  it.each([
    'nous://app/..%5c..%5cmain%5cindex.js',
    'nous://otro/index.html',
    'file:///C:/Windows/win.ini',
    'nous://app/a%00.js',
    'no-es-url',
  ])('[RNF-SEC-001] rechaza %s', (url) => {
    expect(resolveAppPath(root, url)).toBeNull();
  });

  it('[RNF-SEC-001] los segmentos de punto se normalizan sin salir del directorio del renderer', () => {
    expect(resolveAppPath(root, 'nous://app/../main/index.js')).toBe(join(root, 'main', 'index.js'));
    expect(resolveAppPath(root, 'nous://app/%2e%2e/%2e%2e/secret.txt')).toBe(join(root, 'secret.txt'));
  });

  it('[RNF-SEC-001] solo sirve tipos conocidos', () => {
    expect(mimeTypeOf('a.js')).toContain('javascript');
    expect(mimeTypeOf('a.exe')).toBeNull();
  });
});
