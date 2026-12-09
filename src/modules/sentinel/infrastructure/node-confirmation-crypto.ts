import { createHash, randomBytes } from 'node:crypto';
import type { ConfirmationCrypto } from '../application/confirmation-service';

export function createNodeConfirmationCrypto(): ConfirmationCrypto {
  return {
    sha256: (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    randomToken: () => randomBytes(32).toString('base64url'),
  };
}
