import { describe, expect, it } from 'vitest';
import {
  CredentialVault,
  type SafeStoragePort,
  type SecretFileStore,
  type VaultAuditEntry,
} from './credential-vault';

// Doble de pruebas del puerto: invierte bytes y antepone una cabecera. PoC-03 verifica el safeStorage real
// (tools/db/provision/provision.mjs); aquí solo se prueba la lógica de la bóveda.
function fakeStorage(available = true): SafeStoragePort & { reencrypt: boolean } {
  const s = {
    reencrypt: false,
    isAsyncEncryptionAvailable: () => Promise.resolve(available),
    encryptStringAsync: (t: string) =>
      Promise.resolve(
        t.length === 0 ? new Uint8Array(0) : new Uint8Array([0x76, 0x31, 0x30, ...Buffer.from(t).reverse()]),
      ),
    decryptStringAsync: (b: Uint8Array) => {
      const buf = Buffer.from(b);
      if (buf.length === 0) return Promise.resolve({ shouldReEncrypt: false, result: '' });
      if (buf.subarray(0, 3).toString('latin1') !== 'v10')
        return Promise.reject(new Error('cifrado no válido'));
      return Promise.resolve({
        shouldReEncrypt: s.reencrypt,
        result: Buffer.from(buf.subarray(3)).reverse().toString(),
      });
    },
  };
  return s;
}

function memoryFiles(): SecretFileStore & { data: Map<string, Uint8Array>; quarantined: string[] } {
  const data = new Map<string, Uint8Array>();
  const quarantined: string[] = [];
  return {
    data,
    quarantined,
    read: (id) => Promise.resolve(data.get(id) ?? null),
    writeAtomic: (id, d) => {
      data.set(id, d);
      return Promise.resolve();
    },
    quarantine: (id) => {
      data.delete(id);
      quarantined.push(id);
      return Promise.resolve(`cuarentena/${id}`);
    },
    remove: (id) => Promise.resolve(data.delete(id)),
    list: () => Promise.resolve([...data.keys()]),
  };
}

function setup(available = true) {
  const storage = fakeStorage(available);
  const files = memoryFiles();
  const known: string[] = [];
  const audit: VaultAuditEntry[] = [];
  const vault = new CredentialVault({
    storage,
    files,
    registerKnownSecret: (v) => known.push(v),
    audit: (e) => audit.push(e),
  });
  return { vault, storage, files, known, audit };
}

describe('CredentialVault', () => {
  it('[RF-SENTINEL-001] guarda cifrado, descifra en memoria y registra el valor para su redacción', async () => {
    const { vault, files, known, audit } = setup();
    expect((await vault.store('postgres.runtime', 'credencial-sintetica-1', 'c')).ok).toBe(true);
    const raw = files.data.get('postgres.runtime');
    expect(raw && Buffer.from(raw).includes(Buffer.from('credencial-sintetica-1'))).toBe(false);
    const r = await vault.reveal('postgres.runtime', 'c');
    expect(r).toEqual({ ok: true, value: 'credencial-sintetica-1' });
    expect(known).toContain('credencial-sintetica-1');
    expect(audit).toContainEqual({ event: 'guardado', secretId: 'postgres.runtime' });
  });

  it('[RF-SENTINEL-001] rechaza identificadores con rutas, secretos vacíos y demasiado largos', async () => {
    const { vault } = setup();
    for (const id of ['../x', 'a\\b', 'C:', '', 'Mayus', 'a/b']) {
      const r = await vault.store(id, 'valor-sintetico', 'c');
      expect(r.ok).toBe(false);
    }
    const empty = await vault.store('postgres.runtime', '', 'c');
    expect(!empty.ok && empty.error.code).toBe('E-VALIDATION');
    const long = await vault.store('postgres.runtime', 'x'.repeat(5000), 'c');
    expect(!long.ok && long.error.code).toBe('E-VALIDATION');
  });

  it('[RF-SENTINEL-001] sin cifrado disponible no guarda nada', async () => {
    const { vault, files } = setup(false);
    const r = await vault.store('postgres.runtime', 'valor-sintetico', 'c');
    expect(!r.ok && r.error.code).toBe('E-CONFIG');
    expect(files.data.size).toBe(0);
  });

  it('[RF-SENTINEL-001] un archivo vacío o un cifrado inválido se apartan a cuarentena con E-INTEGRITY', async () => {
    const { vault, files, audit } = setup();
    files.data.set('postgres.runtime', new Uint8Array(0));
    const empty = await vault.reveal('postgres.runtime', 'c');
    expect(!empty.ok && empty.error.code).toBe('E-INTEGRITY');
    files.data.set('postgres.migrator', new Uint8Array(Buffer.from('basura')));
    const bad = await vault.reveal('postgres.migrator', 'c');
    expect(!bad.ok && bad.error.code).toBe('E-INTEGRITY');
    expect(files.quarantined).toEqual(['postgres.runtime', 'postgres.migrator']);
    expect(audit.filter((a) => a.event === 'corrupto')).toHaveLength(2);
    expect(!bad.ok && bad.error.message).not.toMatch(/basura/);
  });

  it('[RF-SENTINEL-001] una credencial ausente se informa sin excepción', async () => {
    const { vault } = setup();
    const r = await vault.reveal('postgres.runtime', 'c');
    expect(!r.ok && r.error.code).toBe('E-CONFIG');
    expect(await vault.has('postgres.runtime')).toBe(false);
  });

  it('[RF-SENTINEL-001] vuelve a cifrar cuando safeStorage lo pide', async () => {
    const { vault, storage, audit } = setup();
    await vault.store('postgres.runtime', 'valor-sintetico', 'c');
    storage.reencrypt = true;
    expect((await vault.reveal('postgres.runtime', 'c')).ok).toBe(true);
    expect(audit).toContainEqual({ event: 'reescrito', secretId: 'postgres.runtime' });
  });

  it('[RF-SENTINEL-001] la eliminación es explícita y auditada', async () => {
    const { vault, audit } = setup();
    await vault.store('postgres.runtime', 'valor-sintetico', 'c');
    expect(await vault.remove('postgres.runtime', 'c')).toEqual({ ok: true, value: true });
    expect(await vault.remove('postgres.runtime', 'c')).toEqual({ ok: true, value: false });
    expect(audit.filter((a) => a.event === 'eliminado')).toHaveLength(1);
  });
});
