import { describe, expect, it } from 'vitest';
import {
  PACKET_CHARS,
  ptyControlSchema,
  ptyResponseSchema,
  terminalInputSchema,
  terminalOutputSchema,
} from './protocol';

describe('[RF-TERMINAL-008] [RF-SENTINEL-003] contratos del puerto personal', () => {
  it('solo admite apertura en el canal privado, con versión y shell conocidos', () => {
    const request = { shell: 'cmd', cols: 120, rows: 30, cwd: 'C:\\ejemplo' };
    const open = { type: 'open', v: 1, request };
    expect(ptyControlSchema.safeParse(open).success).toBe(true);
    expect(terminalInputSchema.safeParse(open).success).toBe(false);
    expect(ptyControlSchema.safeParse({ ...open, v: 2 }).success).toBe(false);
    for (const extra of [{ args: ['a'] }, { shell: 'C:\\test.exe' }, { env: {} }, { file: 'otro' }]) {
      expect(ptyControlSchema.safeParse({ ...open, request: { ...request, ...extra } }).success).toBe(false);
    }
  });
  it('rechaza seleccionar otra sesión, datos no válidos y cambios de tamaño excesivos', () => {
    for (const invalid of [
      { type: 'input', data: 'a', sessionId: 'otra' },
      { type: 'input', data: 'a'.repeat(PACKET_CHARS + 1) },
      { type: 'input', data: {} },
      { type: 'resize', cols: 501, rows: 20 },
      { type: 'resize', cols: 20, rows: 0 },
      { type: 'resize', cols: 20.5, rows: 90 },
      { type: 'ack', seq: -1 },
      { type: 'close', pid: 42 },
    ])
      expect(terminalInputSchema.safeParse(invalid).success).toBe(false);
  });
  it('no acepta credenciales ni rutas en la respuesta de control', () => {
    const ready = { v: 1, type: 'ready', pid: 1 };
    expect(ptyResponseSchema.safeParse(ready).success).toBe(true);
    expect(ptyResponseSchema.safeParse({ ...ready, cwd: 'ruta' }).success).toBe(false);
    expect(ptyResponseSchema.safeParse({ ...ready, env: {} }).success).toBe(false);
    expect(terminalOutputSchema.safeParse({ type: 'data', data: 'salida', seq: 1 }).success).toBe(true);
    expect(terminalOutputSchema.safeParse({ type: 'data', data: '', seq: 1 }).success).toBe(false);
  });
});
