import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SecretDetector } from '../../domain/secret-detector';
import { createFileLogger } from './file-logger';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'nous-logs-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('createFileLogger', () => {
  it('[RF-SENTINEL-015] [RNF-OBS-001] [RNF-SEC-002] escribe JSONL con nivel, módulo, evento y correlación, y redacta los secretos sintéticos', async () => {
    const detector = new SecretDetector();
    detector.registerKnownSecret('secreto-sintetico-123');
    const log = createFileLogger({ dir, detector });
    log.log({
      level: 'error',
      module: 'memory',
      event: 'fallo',
      message: 'clave secreto-sintetico-123',
      correlationId: 'c-1',
    });
    log.log({
      level: 'info',
      module: 'memory',
      event: 'dato',
      data: { password: 'p', otro: 'password=abcdefgh' },
    });
    log.log({ level: 'debug', module: 'memory', event: 'omitido' });
    await log.close();
    const text = await readFile(join(dir, 'nous.jsonl'), 'utf8');
    expect(text).not.toContain('secreto-sintetico-123');
    expect(text).not.toContain('abcdefgh');
    const lines = text
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      level: 'error',
      module: 'memory',
      event: 'fallo',
      correlationId: 'c-1',
    });
  });

  it('[RF-STORAGE-001] rota al superar el tamaño, comprime el anterior y respeta el máximo de archivos', async () => {
    let t = Date.parse('2026-12-09T10:00:00Z');
    const log = createFileLogger({
      dir,
      detector: new SecretDetector(),
      maxBytes: 300,
      maxFiles: 2,
      now: () => (t += 1000),
    });
    for (let i = 0; i < 40; i++)
      log.log({ level: 'info', module: 'm', event: 'e', message: `línea ${i} ${'x'.repeat(40)}` });
    await log.close();
    const names = await readdir(dir);
    const rotated = names.filter((n) => n.endsWith('.jsonl.gz'));
    expect(rotated.length).toBe(2);
    expect(names).toContain('nous.jsonl');
    const content = gunzipSync(await readFile(join(dir, rotated[0] ?? ''))).toString('utf8');
    expect(content).toContain('"event":"e"');
  });

  it('[RF-STORAGE-001] rota al cambiar de día', async () => {
    let t = Date.parse('2026-12-09T23:59:58Z');
    const log = createFileLogger({ dir, detector: new SecretDetector(), now: () => t });
    log.log({ level: 'info', module: 'm', event: 'dia1' });
    await log.flush();
    t = Date.parse('2026-12-10T00:00:05Z');
    log.log({ level: 'info', module: 'm', event: 'dia2' });
    await log.close();
    expect((await readdir(dir)).filter((n) => n.endsWith('.gz'))).toHaveLength(1);
    expect(await readFile(join(dir, 'nous.jsonl'), 'utf8')).toContain('dia2');
  });
});
