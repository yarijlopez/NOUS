import { describe, expect, it } from 'vitest';
import {
  evaluateEnvironment,
  parseDiskMark,
  roleName,
  type DatabaseFacts,
  type GuardRequest,
} from './environment';

const ID = '0f8a5c2e-4b1d-4e6f-9a3c-7d2e1b0c9f84';
const OTHER = '11111111-2222-4333-8444-555555555555';

function facts(over: Partial<DatabaseFacts> = {}): DatabaseFacts {
  return {
    serverVersionNum: 170011,
    serverPort: 5432,
    currentDatabase: 'nous_test',
    currentUser: 'nous_test_runtime',
    mark: { environment: 'test', installationId: ID, databaseName: 'nous_test' },
    role: { superuser: false, createDb: false, createRole: false, replication: false, bypassRls: false },
    ...over,
  };
}

function req(over: Partial<GuardRequest> = {}): GuardRequest {
  return {
    purpose: 'suite_pruebas',
    configured: 'test',
    roleClass: 'ejecucion',
    disk: { environment: 'test', installationId: ID },
    database: facts(),
    ...over,
  };
}

describe('EnvironmentGuard (evaluateEnvironment)', () => {
  it('[RF-MEMORY-001] admite un destino de pruebas coherente', () => {
    expect(evaluateEnvironment(req())).toEqual([]);
    expect(evaluateEnvironment(req({ purpose: 'destructiva' }))).toEqual([]);
  });

  it('[RF-MEMORY-001] [RNF-TEST-003] detiene la suite contra una base que no es de pruebas', () => {
    const dev = req({
      database: facts({
        currentDatabase: 'nous_dev',
        currentUser: 'nous_dev_runtime',
        mark: { environment: 'dev', installationId: ID, databaseName: 'nous_dev' },
      }),
    });
    expect(evaluateEnvironment(dev)).toEqual(
      expect.arrayContaining(['base_no_esperada', 'marca_base_distinta', 'rol_no_esperado']),
    );
    expect(
      evaluateEnvironment(req({ configured: 'dev', disk: { environment: 'dev', installationId: ID } })),
    ).toContain('proposito_no_permitido_en_entorno');
  });

  it('[RF-MEMORY-001] detiene si el directorio de destino no es de pruebas o no tiene marca', () => {
    expect(evaluateEnvironment(req({ disk: null }))).toContain('sin_marca_en_disco');
    expect(evaluateEnvironment(req({ disk: { environment: 'app', installationId: ID } }))).toContain(
      'marca_disco_distinta',
    );
    expect(evaluateEnvironment(req({ disk: { environment: 'test', installationId: OTHER } }))).toContain(
      'instalacion_distinta',
    );
  });

  it('[RF-MEMORY-001] detiene si la base no tiene marca o la marca no coincide con su nombre', () => {
    expect(evaluateEnvironment(req({ database: facts({ mark: null }) }))).toContain('sin_marca_en_base');
    expect(
      evaluateEnvironment(
        req({ database: facts({ mark: { environment: 'test', installationId: ID, databaseName: 'otra' } }) }),
      ),
    ).toContain('marca_base_nombre_distinto');
  });

  it('[RF-MEMORY-001] [C-16] rechaza PostgreSQL 18 o un puerto distinto de 5432', () => {
    expect(evaluateEnvironment(req({ database: facts({ serverVersionNum: 180001 }) }))).toContain(
      'version_no_17',
    );
    expect(evaluateEnvironment(req({ database: facts({ serverPort: 5433 }) }))).toContain('puerto_no_5432');
  });

  it('[RNF-SEC-005] rechaza superusuarios, roles con privilegios excesivos y el rol de otra clase', () => {
    for (const flag of ['superuser', 'createDb', 'createRole', 'replication', 'bypassRls'] as const) {
      const role = {
        superuser: false,
        createDb: false,
        createRole: false,
        replication: false,
        bypassRls: false,
        [flag]: true,
      };
      expect(evaluateEnvironment(req({ database: facts({ role }) }))).toContain(
        'rol_con_privilegios_excesivos',
      );
    }
    expect(evaluateEnvironment(req({ roleClass: 'migracion' }))).toContain('rol_no_esperado');
    expect(evaluateEnvironment(req({ database: facts({ currentUser: 'postgres' }) }))).toContain(
      'rol_no_esperado',
    );
  });

  it('[RF-MEMORY-001] no permite migrar app ni verify en M0, ni operaciones destructivas fuera de test o verify', () => {
    const app = req({
      purpose: 'migracion',
      configured: 'app',
      roleClass: 'migracion',
      disk: { environment: 'app', installationId: ID },
      database: facts({
        currentDatabase: 'nous_app',
        currentUser: 'nous_app_migrator',
        mark: { environment: 'app', installationId: ID, databaseName: 'nous_app' },
      }),
    });
    expect(evaluateEnvironment(app)).toEqual(['proposito_no_permitido_en_entorno']);
    expect(evaluateEnvironment({ ...app, purpose: 'destructiva' })).toEqual([
      'proposito_no_permitido_en_entorno',
    ]);
  });

  it('[RF-MEMORY-001] nombres de rol por entorno y clase', () => {
    expect(roleName('dev', 'migracion')).toBe('nous_dev_migrator');
    expect(roleName('test', 'ejecucion')).toBe('nous_test_runtime');
    expect(roleName('verify', 'ejecucion')).toBe('nous_app_runtime');
  });

  it('[RF-MEMORY-001] la marca en disco se valida como dato no confiable', () => {
    expect(parseDiskMark({ environment: 'test', installationId: ID, extra: 1 })).toEqual({
      environment: 'test',
      installationId: ID,
    });
    for (const bad of [
      null,
      'x',
      {},
      { environment: 'prod', installationId: ID },
      { environment: 'test', installationId: 'X' },
    ])
      expect(parseDiskMark(bad)).toBeNull();
  });
});
