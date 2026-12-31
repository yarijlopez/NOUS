import { BrowserWindow, dialog, webContents } from 'electron';
import { z } from 'zod';
import type { ManualBackupService } from '../services/manual-backup';
import type { SensitiveAction } from '../../../modules/sentinel/public';
import { IpcChannel } from '../../../shared/contracts/ipc/channels';
import { fail, ok } from '../../../shared/kernel/result';
import type { Runtime } from '../runtime';
import type { IpcGateway } from './gateway';
const createBackup: SensitiveAction<{ directory: string; environment: string }> = {
  id: 'respaldo.crear',
  describe: ({ directory, environment }) => ({
    title: 'Crear copia cifrada',
    message: '¿Guardar una copia local de la base de NOUS (' + environment + ')?',
    detail:
      directory +
      '\n\nRequiere la misma cuenta de Windows y el perfil de NOUS. La restauración aún no ha sido verificada.',
  }),
};
export function registerBackup(gateway: IpcGateway, rt: Runtime, service: ManualBackupService) {
  // La ruta nunca se acepta desde Studio. La selección y el token permanecen en main.
  gateway.register({
    channel: IpcChannel.backupCreate,
    kind: 'orden',
    maxPerSecond: 1,
    input: z.strictObject({}),
    output: z
      .strictObject({
        fileName: z.string().max(128),
        bytes: z.int().positive(),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
        createdAt: z.iso.datetime(),
        verified: z.literal(false),
      })
      .nullable(),
    async handle(_, { origin, correlationId }) {
      await rt.booted;
      const wc = webContents.fromId(origin.webContentsId);
      const owner = wc ? BrowserWindow.fromWebContents(wc) : null;
      if (!owner || !wc) return fail('E-POLICY', 'Ventana no disponible.', correlationId);
      if (!rt.core()) return fail('E-DB', 'No hay conexión con la base de NOUS.', correlationId);
      const chosen = await dialog.showOpenDialog(owner, {
        title: 'Guardar una copia local cifrada',
        properties: ['openDirectory', 'createDirectory', 'dontAddToRecent'],
      });
      const directory = chosen.filePaths[0];
      if (chosen.canceled || !directory) return ok(null);
      const params = { directory, environment: rt.environment.name };
      const grant = await rt.confirmations.request(createBackup, params, {}, origin, correlationId);
      if (!grant.ok) return grant;
      if (wc.isDestroyed() || wc.mainFrame.frameToken !== origin.frameToken)
        return fail('E-POLICY', 'La ventana cambió.', correlationId);
      const permission = rt.confirmations.consume(
        grant.value.token,
        createBackup,
        params,
        {},
        origin,
        correlationId,
      );
      if (!permission.ok) return permission;
      const receipt = await service.create(directory, correlationId);
      await rt.audit({
        actor: 'usuaria',
        action: receipt.ok ? 'respaldo.creado' : 'respaldo.fallido',
        details: { resultado: receipt.ok ? 'cifrada' : receipt.error.code },
      });
      return receipt;
    },
  });
}
