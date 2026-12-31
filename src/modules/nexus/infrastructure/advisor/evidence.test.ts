// Registros sintéticos fuera de cualquier raíz de NOUS. No se usa el ejecutable de un proveedor.
import { createHash } from 'node:crypto';
import { mkdtemp, realpath, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { cases, revision, verifyEvidence } from './evidence';
import type { Profile } from './profile';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
it.each(['codex', 'claude-code'] as const)(
  '[RF-NEXUS-020] %s identifica exactamente la fase que impide verificar una suite sintética',
  async (provider) => {
    const root = await realpath(await mkdtemp(join(tmpdir(), 'nous-checks-')));
    try {
      const profile: Profile = {
        root,
        provider,
        config: root,
        cwd: root,
        env: {},
        exe: join(root, 'testigo.txt'),
      };
      const version = '1.2.3';
      const check = () => verifyEvidence(profile, version);
      const dir = join(root, 'data', 'advisor-checks', provider);
      const files = join(dir, version);
      const pin = join(dir, 'aprobacion.sha256');
      const file = join(files, 'acta.json');
      expect(await check()).toBe('missing');
      expect(await verifyEvidence(profile, '../otra')).toBe('invalid');
      await mkdir(files, { recursive: true });
      const items = cases(provider).map((id) => ({
        id,
        body: JSON.stringify({
          id,
          provider,
          version,
          result: 'superada',
          observacion: 'Datos sintéticos de la prueba de contrato.',
          evidencias: ['Doble de ' + id],
        }),
      }));
      const record = {
        kind: 'suite_aislamiento',
        result: 'superada',
        adapter_version: revision,
        provider,
        version,
        binary_sha256: sha('ejecutable ficticio'),
        finished_at: '2000-01-01T00:00:00Z',
        scope: 'texto_sin_herramientas',
        cases: items.map(({ id, body }) => ({ id, result: 'superada', sha256: sha(body) })),
      };
      const data = JSON.stringify(record);
      await writeFile(file, data);
      expect(await check()).toBe('unsigned');
      await writeFile(pin, sha('otra acta'));
      expect(await check()).toBe('invalid');
      await writeFile(pin, sha(data));
      expect(await check()).toBe('case');
      for (const { id, body } of items) await writeFile(join(files, id + '.json'), body);
      expect(await check()).toBe('binary');
      await writeFile(profile.exe, 'ejecutable ficticio');
      expect(await check()).toBe('verified');
      if (provider === 'claude-code') {
        // Aunque se apruebe la huella, un acta incompleta no debe habilitar el canal.
        for (const required of ['PoC-11', 'DP-02']) {
          const partial = JSON.stringify({
            ...record,
            cases: record.cases.filter((item) => item.id !== required),
          });
          await writeFile(file, partial);
          await writeFile(pin, sha(partial));
          expect(await check()).toBe('invalid');
        }
        await writeFile(file, data);
        await writeFile(pin, sha(data));
      } else {
        expect(record.cases).toHaveLength(17);
      }
      await writeFile(profile.exe, 'cambió el archivo');
      expect(await check()).toBe('binary');
      await writeFile(join(files, 'ISO-12.json'), '{}');
      expect(await check()).toBe('case');
      const old = JSON.stringify({ ...record, adapter_version: 'advisor-text-1' });
      await writeFile(file, old);
      await writeFile(pin, sha(old));
      expect(await check()).toBe('invalid');
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  },
);
