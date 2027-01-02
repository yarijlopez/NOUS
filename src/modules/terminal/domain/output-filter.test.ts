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
  // Windows PowerShell 5.1 lee UTF-8 como Windows-1252: los bytes 9D y 90 de «”», «═» o «←» llegan como los
  // controles de 8 bits OSC y DCS, sin terminador. Antes ocultaban todo lo que se mostraba después.
  it('[RF-TERMINAL-001] sigue mostrando la salida tras leer un texto UTF-8 con Windows PowerShell', () => {
    const decode = (text: string) => new TextDecoder('windows-1252').decode(new TextEncoder().encode(text));
    const file = decode('Di “hola”.\r\n═══ 🐛 ←\r\n');
    expect(file).toContain('\x9d');
    expect(file).toContain('\x90');
    const visible = file.replace(/[\x90\x9d]/g, '') + 'PS C:\\demo> dir\r\n';
    for (let i = 0; i <= file.length; i++) {
      const filter = new OutputFilter();
      const shown = filter.push(file.slice(0, i)) + filter.push(file.slice(i));
      expect(shown + filter.push('PS C:\\demo> dir\r\n')).toBe(visible);
    }
  });
  it('un inicio de cadena de 8 bits no llega a xterm y su contenido queda como texto sin efecto', () => {
    for (const start of ['\x90', '\x98', '\x9d', '\x9e', '\x9f'])
      for (const before of ['', '\x1b', '\x1b\x00', '\x1b' + start, start])
        for (const end of ['\x07', '\x9c', '']) {
          const filter = new OutputFilter();
          const value = 'A' + before + start + '52;c;YWJj' + end + 'B';
          expect(Array.from(value, (c) => filter.push(c)).join('')).toBe('A52;c;YWJjB');
          expect(new OutputFilter().push(value)).toBe('A52;c;YWJjB');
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
