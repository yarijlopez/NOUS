import { describe, expect, it } from 'vitest';
import type { SettingRecord, SettingsRepository } from '../../../modules/memory/public';
import type { AuditRecordInput } from '../../../modules/sentinel/public';
import { PreferencesService } from './preferences';

function fakeSettings(): SettingsRepository & { map: Map<string, unknown> } {
  const map = new Map<string, unknown>();
  const rec = (key: string): SettingRecord => ({
    key,
    value: map.get(key),
    schemaVersion: 1,
    updatedAt: new Date(0),
  });
  return {
    map,
    getGlobal: (keys) => Promise.resolve(keys.filter((k) => map.has(k)).map(rec)),
    setGlobal: (k, v) => Promise.resolve(void map.set(k, v)),
    resetGlobal: (k) => Promise.resolve(map.delete(k)),
    getForProject: () => Promise.resolve([]),
    setForProject: () => Promise.resolve(),
    setProjectBatch: () => Promise.resolve(),
  } as SettingsRepository & { map: Map<string, unknown> };
}

function setup() {
  const settings = fakeSettings();
  const audit: AuditRecordInput[] = [];
  const svc = new PreferencesService({
    settings,
    audit: (e) => Promise.resolve(audit.push(e)),
    now: () => 0,
  });
  return { settings, audit, svc };
}

describe('PreferencesService', () => {
  it('[RF-STUDIO-012] persiste y restaura el tema y la vista', async () => {
    const { svc, settings } = setup();
    expect((await svc.get()).tema).toBe('sistema');
    expect((await svc.set('tema', 'oscuro', 'c')).ok).toBe(true);
    expect((await svc.set('vista', 'proyectos', 'c')).ok).toBe(true);
    const again = new PreferencesService({ settings, audit: () => Promise.resolve(), now: () => 0 });
    expect(await again.get()).toMatchObject({ tema: 'oscuro', vista: 'proyectos' });
  });

  it('[RF-STUDIO-008] audita el cambio con el valor anterior y el nuevo', async () => {
    const { svc, audit } = setup();
    await svc.set('movimiento', 'reducido', 'c');
    expect(audit[0]).toMatchObject({
      action: 'preferencia.cambiada',
      details: { anterior: 'sistema', nuevo: 'reducido' },
    });
  });

  it.each([
    'sentinel.aprobacionObligatoria',
    'policy.requireApproval',
    'aprobaciones.desactivar',
    'seguridad',
  ])('[RF-STUDIO-008] rechaza y audita el intento de cambiar %s', async (key) => {
    const { svc, audit, settings } = setup();
    const r = await svc.set(key, false, 'c');
    expect(!r.ok && r.error.code).toBe('E-POLICY');
    expect(audit[0]).toMatchObject({
      action: 'preferencia.rechazada',
      details: { motivo: 'politica_no_configurable' },
    });
    expect(settings.map.size).toBe(0);
  });

  it('[RF-STUDIO-008] rechaza claves desconocidas y valores fuera del catálogo', async () => {
    const { svc } = setup();
    expect((await svc.set('otra', 1, 'c')).ok).toBe(false);
    expect((await svc.set('tema', 'rosa', 'c')).ok).toBe(false);
  });

  it('[RF-STUDIO-009] guarda y borra el proyecto activo', async () => {
    const { svc } = setup();
    await svc.setActiveProject('9b2f6a1e-3c4d-4e5f-8a7b-1c2d3e4f5a6b');
    expect(await svc.activeProject()).toBe('9b2f6a1e-3c4d-4e5f-8a7b-1c2d3e4f5a6b');
    await svc.setActiveProject(null);
    expect(await svc.activeProject()).toBeNull();
  });
});
