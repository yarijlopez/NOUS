import { describe, expect, it } from 'vitest';
import { isTrustedSender } from './sender';

const trusted = { windowIds: new Set([7]), origins: ['nous://app'] };
const good = { webContentsId: 7, frameUrl: 'nous://app/index.html', isMainFrame: true };

describe('isTrustedSender', () => {
  it('[RF-SENTINEL-003] acepta el marco principal de una ventana de NOUS con su origen', () => {
    expect(isTrustedSender(good, trusted)).toBe(true);
  });

  it.each([
    ['ventana no registrada', { ...good, webContentsId: 8 }],
    ['subframe', { ...good, isMainFrame: false }],
    ['marco destruido', { ...good, frameUrl: null }],
    ['origen remoto', { ...good, frameUrl: 'https://example.com/' }],
    ['origen de archivo', { ...good, frameUrl: 'file:///C:/x/index.html' }],
    ['otro host del esquema', { ...good, frameUrl: 'nous://otro/index.html' }],
  ])('[RF-SENTINEL-003] rechaza %s', (_n, facts) => {
    expect(isTrustedSender(facts, trusted)).toBe(false);
  });
});
