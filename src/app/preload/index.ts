// Preload mínimo (ARCHITECTURE §12.2): objeto congelado con una función por operación del contrato.
// Nunca expone ipcRenderer ni un invoke genérico.
import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CONTRACT_VERSION, IpcChannel, type NousApi } from '../../shared/contracts/ipc/channels';

const api: NousApi = Object.freeze({
  contractVersion: IPC_CONTRACT_VERSION,
  system: Object.freeze({
    getInfo: () => ipcRenderer.invoke(IpcChannel.systemGetInfo, {}),
  }),
});

contextBridge.exposeInMainWorld('nous', api);
