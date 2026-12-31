// API pública de Sentinel. Los demás módulos y la raíz de composición solo importan desde aquí.
export { watchWindowsTree, type WindowsTree } from './infrastructure/windows-tree';
export {
  ConfirmationService,
  type Clock,
  type ConfirmationAuditEntry,
  type ConfirmationPrompt,
  type ConfirmationText,
  type IssuedConfirmation,
  type SensitiveAction,
} from './application/confirmation-service';
export type { ConfirmationContext, ConfirmationOrigin } from './domain/confirmation';
export { createNodeConfirmationCrypto } from './infrastructure/node-confirmation-crypto';
export {
  CredentialVault,
  SECRET_ID_PATTERN,
  type CredentialVaultDeps,
  type SafeStoragePort,
  type SecretFileStore,
  type VaultAuditEntry,
} from './application/credential-vault';
export {
  BUILTIN_RULES,
  SecretDetector,
  validateCustomPattern,
  type Finding,
  type RedactionResult,
} from './domain/secret-detector';
export {
  buildChildEnv,
  describeEnv,
  BASE_ENV_ALLOWLIST,
  type ChildEnvOptions,
} from './infrastructure/env-builder';
export { createFileSecretStore, isVaultPath, vaultDirectory } from './infrastructure/vault/file-secret-store';
export {
  createFileLogger,
  nullLogger,
  type LogEntry,
  type Logger,
  type LogLevel,
} from './infrastructure/logging/file-logger';
export {
  ACTION_PATTERN,
  AuditService,
  auditPayload,
  type AuditActor,
  type AuditChainRow,
  type AuditRecordInput,
  type AuditServiceDeps,
  type AuditStore,
  type ChainVerification,
  type HashFn,
} from './application/audit-service';
export {
  defaultProtectedLocations,
  isWithin,
  PathGuard,
  pathKey,
  type CanonicalPath,
  type CanonicalResult,
  type PathGuardOptions,
  type PathProblem,
} from './infrastructure/path-guard';
