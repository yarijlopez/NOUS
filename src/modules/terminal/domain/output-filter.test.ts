import { describe, expect, it } from 'vitest';
import { OutputFilter } from './output-filter';

describe('[RF-SENTINEL-020] [RF-TERMINAL-008] CT-T-03', () => {
  it('preserva colores, posición del cursor, texto visible y Unicode', () => {
    const text = 'á👩\x1b[31mrojo\x1b[0m\r\n\x1b[4;12H';
    for (let i = 0; i < text.length; i++) {
      const filter = new OutputFilter();
      expect(filter.push(text.slice(0, i)) + filter.push(text.slice(i))).toBe(text);
    }
  });
  it('bloquea títulos, hipervínculos, notificaciones y portapapeles incluso con fragmentación', () => {
    const payloads = [
      '\x1b]0;título\x07',
      '\x1b]52;c;ZWplbXBsbw==\x1b\\',
      '\x9d52;c;YWJj\x9c',
      '\x1b]8;;https://example.invalid\x1b\\',
      '\x1b]9;aviso\x07',
      '\x1bPqdatos\x1b\\',
      '\x1b_aviso\x1b\\',
      '\x1b\x00]52;;ejemplo\x07',
    ];
    for (const value of payloads) {
      const filter = new OutputFilter();
      expect(Array.from('A' + value + 'B', (c) => filter.push(c)).join('')).toBe('AB');
    }
  });
  it('no acumula una cadena sin terminar y después de ST recupera la salida', () => {
    const filter = new OutputFilter();
    expect(filter.push('inicio\x1b]')).toBe('inicio');
    expect(filter.push('x'.repeat(1000000))).toBe('');
    expect(filter.push('\x1b')).toBe('');
    expect(filter.push('\\final')).toBe('final');
  });
});
