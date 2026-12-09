// API pública de Sentinel. Los demás módulos y la raíz de composición solo importan desde aquí.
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
