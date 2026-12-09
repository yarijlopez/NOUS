// Adaptador del puerto ConfirmationPrompt: diálogo nativo de main con texto generado por main.
import { BrowserWindow, dialog, webContents } from 'electron';
import type {
  ConfirmationOrigin,
  ConfirmationPrompt,
  ConfirmationText,
} from '../../../modules/sentinel/public';

export function createNativeConfirmationPrompt(): ConfirmationPrompt {
  return {
    async confirm(origin: ConfirmationOrigin, text: ConfirmationText): Promise<boolean> {
      const contents = webContents.fromId(origin.webContentsId);
      const owner = contents ? BrowserWindow.fromWebContents(contents) : null;
      if (!owner) return false;
      const { response } = await dialog.showMessageBox(owner, {
        type: 'warning',
        title: text.title,
        message: text.message,
        detail: text.detail,
        buttons: ['Cancelar', 'Confirmar'],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
      return response === 1;
    },
  };
}
