// API pública de Memory. Solo la infraestructura de Memory importa `pg` y Drizzle (AD-26).
export type {
  AgentRecord,
  AgentRepository,
  AuditRepository,
  AuditRow,
  NewProject,
  NewTask,
  NewTransition,
  ProjectRecord,
  ProjectRepository,
  ProjectStatus,
  RunRecord,
  RunRepository,
  SettingRecord,
  SettingScope,
  SettingsRepository,
  SettingUpdatedVia,
  TaskCreatedVia,
  TaskRecord,
  TransitionRecord,
} from './application/ports';
export {
  DATABASE_BY_ENVIRONMENT,
  evaluateEnvironment,
  parseDiskMark,
  roleName,
  type DatabaseFacts,
  type DiskMark,
  type EnvironmentName,
  type GuardDiscrepancy,
  type GuardPurpose,
  type RoleClass,
} from './domain/environment';
export { DISK_MARK_FILE, readDiskMark } from './infrastructure/disk-mark';
export {
  openMemory,
  type MemoryConfig,
  type MemoryHandle,
  type SchemaInfo,
} from './infrastructure/memory-service';
export {
  connectionFailure,
  createPool,
  SCHEMA_PATTERN,
  type ConnectionSettings,
} from './infrastructure/postgres/connection';
export { readDatabaseFacts } from './infrastructure/postgres/facts';
export {
  isDestructive,
  lintMigrations,
  loadMigrations,
  runMigrations,
  type MigrationFile,
  type MigrationLint,
  type MigrationOutcome,
} from './infrastructure/postgres/migrations';
export {
  createTestSchema,
  dropTestSchema,
  guardConnection,
  migrateWithGuard,
  TEST_SCHEMA_PATTERN,
  verifyPool,
  type GuardContext,
} from './infrastructure/postgres/operations';

export {
  captureDatabaseSnapshot,
  SnapshotError,
  type DatabaseSnapshot,
  type SnapshotOptions,
} from './infrastructure/database-backup/postgres-snapshot';
