import { describe, expect, it, vi } from 'vitest';
import { SnapshotError, type SnapshotOptions } from '../../../modules/memory/public';
import { ManualBackupService } from './manual-backup';

const directory = 'D:\\copias';
function setup() {
  let envelope = '';
  const storage = {
    isAsyncEncryptionAvailable: vi.fn(async () => true),
    encryptStringAsync: vi.fn(async (text: string) => {
      envelope = text;
      return Uint8Array.of(4, 7, 9);
    }),
    decryptStringAsync: vi.fn(async () => ({ result: envelope, shouldReEncrypt: false })),
  };
  const runtimePassword = vi.fn(async () => 'prueba-ficticia');
  const capture = vi.fn(async (options: SnapshotOptions) => {
    expect(options.environment).toBe('test');
    expect(options.childEnv()['PGPASSWORD']).toBeUndefined();
    expect(options.childEnv('ficticio')['PGPASSWORD']).toBe('ficticio');
    expect(options.containsSecret('password=' + 'canario')).toBe(true);
    return {
      data: Buffer.from('PGDMP-ejemplo'),
      schemaVersion: 3,
      postgresVersion: '17.11',
      pgDumpVersion: '17.11',
      auditMaxSeq: '25',
    };
  });
  const save = vi.fn(async () => Promise.resolve());
  const checkDestination = vi.fn(async () => true);
  const service = new ManualBackupService(
    {
      environment: {
        name: 'test',
        environmentRoot: 'C:\\ejemplo',
        runRoot: 'C:\\ejemplo\\prueba',
        schema: 't_ejemplo1',
        userDataDir: null,
      },
      appVersion: '0.1.0',
      storage,
      runtimePassword,
    },
    { capture, save, checkDestination },
  );
  return { service, storage, capture, save, checkDestination, readEnvelope: () => JSON.parse(envelope) };
}

describe('[RF-MEMORY-013] copia local con dobles, sin archivos ni bases reales', () => {
  it('escribe únicamente el cifrado y devuelve un comprobante sin volcado ni estado de restauración válido', async () => {
    const { service, save, readEnvelope } = setup();
    const result = await service.create(directory, 'c1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.verified).toBe(false);
    expect(result.value.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.value.fileName).toMatch(/^NOUS-test-[\da-f-]+\.nousbackup$/);
    expect(save).toHaveBeenCalledWith(expect.stringContaining(result.value.fileName), Buffer.from([4, 7, 9]));
    expect(JSON.stringify(result)).not.toContain('PGDMP');
    expect(readEnvelope().manifest).toMatchObject({
      schema: 't_ejemplo1',
      schemaVersion: 3,
      pgDumpVersion: '17.11',
      postgresVersion: '17.11',
      auditMaxSeq: '25',
      verified: false,
      files: [{ name: 'database.dump', bytes: 13, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) }],
    });
  });
  it('detiene la operación antes de pedir la instantánea si el cifrado no está disponible', async () => {
    const { service, capture, storage, save } = setup();
    storage.isAsyncEncryptionAvailable.mockResolvedValue(false);
    expect(await service.create(directory, 'c2')).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
    expect(capture).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it('no escribe si el descifrado no coincide', async () => {
    const { service, storage, save } = setup();
    storage.decryptStringAsync.mockResolvedValue({ result: 'distinto', shouldReEncrypt: false });
    expect(await service.create(directory, 'c3')).toMatchObject({
      ok: false,
      error: { code: 'E-INTEGRITY' },
    });
    expect(save).not.toHaveBeenCalled();
  });
  it('rechaza cambiar el destino durante la captura', async () => {
    const { service, checkDestination, save } = setup();
    checkDestination.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect(await service.create(directory, 'c4')).toMatchObject({ ok: false, error: { code: 'E-DISK' } });
    expect(save).not.toHaveBeenCalled();
  });
  it('impide dos copias concurrentes y se recupera de un error sin filtrar su contenido', async () => {
    const { service, capture, save } = setup();
    capture.mockRejectedValueOnce(new Error('dato-reservado'));
    const first = service.create(directory, 'c5');
    expect(await service.create(directory, 'c6')).toMatchObject({ ok: false, error: { code: 'E-CONFLICT' } });
    const failure = await first;
    expect(failure).toMatchObject({ ok: false, error: { code: 'E-DB' } });
    expect(JSON.stringify(failure)).not.toContain('dato-reservado');
    expect(save).not.toHaveBeenCalled();
    expect((await service.create(directory, 'c7')).ok).toBe(true);
  });
  it('[RF-SENTINEL-022] rechaza una captura marcada como sensible', async () => {
    const { service, capture, save } = setup();
    capture.mockRejectedValueOnce(new SnapshotError('sensitive'));
    expect(await service.create(directory, 'c8')).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
    expect(save).not.toHaveBeenCalled();
  });
});
