// Copia manual local de la base. El diálogo y la confirmación se resuelven en main antes
// de llamar a create(). El renderer nunca recibe el SQL, el volcado ni las credenciales.
import { createHash, randomUUID } from 'node:crypto';
import { open, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import {
  captureDatabaseSnapshot,
  SnapshotError,
  type SnapshotOptions,
  type DatabaseSnapshot,
} from '../../../modules/memory/public';
import {
  buildChildEnv,
  defaultProtectedLocations,
  isWithin,
  PathGuard,
  SecretDetector,
  type SafeStoragePort,
} from '../../../modules/sentinel/public';
import { fail, ok, type Result } from '../../../shared/kernel/result';
import type { EnvironmentSelection } from '../environment';

interface BackupConfig {
  environment: EnvironmentSelection;
  appVersion: string;
  runtimePassword: () => Promise<string>;
  storage: SafeStoragePort;
  detector?: SecretDetector;
}

export interface ManualBackupReceipt {
  fileName: string;
  bytes: number;
  sha256: string;
  createdAt: string;
  verified: false;
}

interface BackupIO {
  checkDestination(directory: string, environment: EnvironmentSelection): Promise<boolean>;
  capture(options: SnapshotOptions): Promise<DatabaseSnapshot>;
  save(file: string, data: Buffer): Promise<void>;
}

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

const io: BackupIO = {
  async checkDestination(directory, environment) {
    const guard = new PathGuard(defaultProtectedLocations(process.env));
    const result = await guard.canonicalDirectory(directory);
    if (
      !result.ok ||
      directory !== result.value.canonical ||
      isWithin(environment.environmentRoot, directory) ||
      isWithin(environment.runRoot, directory)
    )
      return false;
    const free = await statfs(directory);
    return free.bavail * free.bsize >= 32 * 1024 * 1024;
  },
  capture: captureDatabaseSnapshot,
  async save(file, data) {
    // Sin reemplazar archivos, enlaces ni destinos ya existentes. Leer desde el mismo handle
    // evita aceptar como correcto un fichero diferente si la ruta ha cambiado.
    const fd = await open(file, 'wx+', 0o600);
    try {
      await fd.writeFile(data);
      await fd.sync();
      const check = Buffer.alloc(data.length);
      let offset = 0;
      while (offset < check.length) {
        const { bytesRead } = await fd.read(check, offset, check.length - offset, offset);
        if (!bytesRead) throw new Error('E-DISK');
        offset += bytesRead;
      }
      if ((await fd.stat()).size !== data.length || !check.equals(data)) throw new Error('E-DISK');
    } finally {
      await fd.close();
    }
  },
};

export class ManualBackupService {
  readonly #config: BackupConfig;
  readonly #io: BackupIO;
  #busy = false;

  constructor(config: BackupConfig, ports: BackupIO = io) {
    this.#config = config;
    this.#io = ports;
  }

  async create(directory: string, correlationId: string): Promise<Result<ManualBackupReceipt>> {
    if (this.#busy) return fail('E-CONFLICT', 'Ya hay una copia en curso.', correlationId);
    this.#busy = true;
    const { environment, storage, appVersion, runtimePassword } = this.#config;
    const detector = this.#config.detector ?? new SecretDetector();
    let stage: 'destination' | 'encryption' | 'capture' | 'write' = 'destination';
    try {
      if (!(await this.#io.checkDestination(directory, environment)))
        return fail(
          'E-DISK',
          'Elige una carpeta local no protegida con al menos 32 MB libres.',
          correlationId,
        );
      stage = 'encryption';
      if (!(await storage.isAsyncEncryptionAvailable()))
        return fail('E-POLICY', 'El cifrado de Windows no está disponible.', correlationId);
      const createdAt = new Date().toISOString();
      const fileName =
        'NOUS-' + environment.name + '-' + createdAt.slice(0, 10) + '-' + randomUUID() + '.nousbackup';
      stage = 'capture';
      const snapshot = await this.#io.capture({
        environment: environment.name,
        environmentRoot: environment.environmentRoot,
        schema: environment.schema,
        runtimePassword,
        childEnv: (password) =>
          buildChildEnv({
            base: process.env,
            tempDir: join(environment.runRoot, 'tmp'),
            set: {
              PGCONNECT_TIMEOUT: '5',
              PGSSLMODE: 'disable',
              PGGSSENCMODE: 'disable',
              ...(password ? { PGPASSWORD: password } : {}),
            },
          }),
        containsSecret: (text) => detector.redact(text).findings.length > 0,
      });
      stage = 'encryption';
      const { data, schemaVersion, postgresVersion, pgDumpVersion, auditMaxSeq } = snapshot;
      const envelope = JSON.stringify({
        format: 'nous.database.v1',
        manifest: {
          createdAt,
          environment: environment.name,
          schema: environment.schema,
          appVersion,
          schemaVersion,
          postgresVersion,
          pgDumpVersion,
          auditMaxSeq,
          verified: false,
          files: [{ name: 'database.dump', bytes: data.length, sha256: sha256(data) }],
        },
        dump: data.toString('base64'),
      });
      data.fill(0);
      const encrypted = Buffer.from(await storage.encryptStringAsync(envelope));
      if (
        !encrypted.length ||
        encrypted.includes(Buffer.from('nous.database.v1')) ||
        (await storage.decryptStringAsync(encrypted)).result !== envelope
      )
        return fail('E-INTEGRITY', 'No se pudo comprobar el cifrado. Se canceló la copia.', correlationId);
      stage = 'write';
      if (!(await this.#io.checkDestination(directory, environment)))
        return fail(
          'E-DISK',
          'El destino cambió o se quedó sin espacio. Selecciona otra carpeta.',
          correlationId,
        );
      await this.#io.save(join(directory, fileName), encrypted);
      return ok({ fileName, bytes: encrypted.length, sha256: sha256(encrypted), createdAt, verified: false });
    } catch (error) {
      if (error instanceof SnapshotError) {
        switch (error.reason) {
          case 'guard':
            return fail('E-CONFIG', 'La base de datos no coincide con el entorno activo.', correlationId);
          case 'tools':
            return fail('E-CONFIG', 'Se necesitan pg_dump y pg_restore de PostgreSQL 17.', correlationId);
          case 'limit':
            return fail('E-RESOURCE', 'La base supera el límite de esta copia local.', correlationId);
          case 'sensitive':
            return fail('E-POLICY', 'Se detectaron datos sensibles y se canceló la copia.', correlationId);
          case 'dump':
            return fail('E-INTEGRITY', 'No se pudo generar y leer el volcado de PostgreSQL.', correlationId);
        }
      }
      if (stage === 'capture')
        return fail('E-DB', 'No se pudo obtener una instantánea de la base activa.', correlationId);
      if (stage === 'encryption')
        return fail('E-INTEGRITY', 'Falló el cifrado de la copia local.', correlationId);
      return fail(
        'E-DISK',
        'No se pudo guardar la copia. Cualquier archivo incompleto debe descartarse.',
        correlationId,
      );
    } finally {
      this.#busy = false;
    }
  }
}
