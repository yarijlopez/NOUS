// Preload mínimo (ARCHITECTURE §12.2): objeto congelado con una función por operación del contrato.
// Nunca expone ipcRenderer ni un invoke genérico. Los eventos llegan por un MessagePort dedicado que main entrega
// una sola vez; el renderer solo recibe lotes ya validados por main, nunca el puerto.
import { terminal } from './terminal';
import type { CopyAuthorization } from '../../shared/contracts/ipc/patch-review';
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import {
  EVENTS_PORT_CHANNEL,
  IPC_CONTRACT_VERSION,
  IpcChannel,
  type EventBatch,
  type NousApi,
} from '../../shared/contracts/ipc/channels';

const invoke = (channel: string, payload: unknown) => ipcRenderer.invoke(channel, payload);

interface EventPort {
  onmessage: ((m: { data: unknown }) => void) | null;
  start(): void;
}

const listeners = new Set<(batch: EventBatch) => void>();
let port: EventPort | null = null;
let requested = false;

ipcRenderer.on(EVENTS_PORT_CHANNEL, (event: IpcRendererEvent) => {
  if (port) return; // Solo se acepta el primer puerto entregado por main.
  const p = event.ports[0] as unknown as EventPort | undefined;
  if (!p) return;
  port = p;
  p.onmessage = (m) => {
    // Forma mínima del lote; su contenido lo construye main con los tipos del contrato. Un lote mal formado se
    // descarta, y el salto de secuencia hace que el renderer vuelva a consultar el estado por IPC.
    const b = m.data as Partial<EventBatch> | null;
    if (!b || typeof b !== 'object' || !Number.isSafeInteger(b.seq) || !Array.isArray(b.events)) return;
    for (const l of listeners) l(b as EventBatch);
  };
  p.start();
});

function deepFreeze<T extends object>(o: T): T {
  for (const v of Object.values(o)) if (typeof v === 'object' && v !== null) deepFreeze(v as object);
  return Object.freeze(o);
}

const api = deepFreeze<NousApi>({
  terminal,
  backup: { create: () => invoke(IpcChannel.backupCreate, {}) },
  patchReview: {
    preview: (input) => invoke(IpcChannel.patchPreview, input),
    exportSelection: (input) => invoke(IpcChannel.patchExport, input),
    applyCopy: async (input) => {
      const issued: CopyAuthorization = await invoke(IpcChannel.patchCopyConfirm, input);
      if (!issued.ok) return issued;
      return invoke(IpcChannel.patchCopyApply, { input, ...issued.value });
    },
    checkCopy: (projectId) => invoke(IpcChannel.patchCopyCheck, { projectId }),
    latestCopy: (projectId) => invoke(IpcChannel.patchCopyLatest, { projectId }),
  },
  budget: {
    get: (projectId) => invoke(IpcChannel.budgetGet, { projectId }),
    set: (input) => invoke(IpcChannel.budgetSet, input),
  },
  notes: {
    learning: (input) => invoke(IpcChannel.notesLearning, input),
    choices: (projectId) => invoke(IpcChannel.notesChoices, { projectId }),
    list: (input) => invoke(IpcChannel.notesList, input),
    change: (input) => invoke(IpcChannel.notesChange, input),
  },
  consult: {
    status: (projectId, provider) => invoke(IpcChannel.consultStatus, { projectId, provider }),
    login: (projectId, provider) => invoke(IpcChannel.consultLogin, { projectId, provider }),
    cancelLogin: (projectId, provider) => invoke(IpcChannel.consultCancelLogin, { projectId, provider }),
    preview: (value) => invoke(IpcChannel.consultPreview, value),
    confirm: (p) => invoke(IpcChannel.consultConfirm, p),
    submit: (preview, token) => invoke(IpcChannel.consultSubmit, { preview, token }),
    cancel: (projectId, provider) =>
      invoke(IpcChannel.consultCancel, provider === undefined ? { projectId } : { projectId, provider }),
    history: (projectId) => invoke(IpcChannel.consultHistory, { projectId }),
    closeInterrupted: (projectId, id) => invoke(IpcChannel.consultCloseInterrupted, { projectId, id }),
  },
  contractVersion: IPC_CONTRACT_VERSION,
  system: {
    getInfo: () => invoke(IpcChannel.systemGetInfo, {}),
    getStatus: () => invoke(IpcChannel.systemGetStatus, {}),
  },
  projects: {
    list: () => invoke(IpcChannel.projectsList, {}),
    pickAndRegister: () => invoke(IpcChannel.projectsPickAndRegister, {}),
    select: (projectId: string | null) => invoke(IpcChannel.projectsSelect, { projectId }),
    rename: (projectId: string, name: string) => invoke(IpcChannel.projectsRename, { projectId, name }),
    unregister: (projectId: string, confirmationToken: string) =>
      invoke(IpcChannel.projectsUnregister, { projectId, confirmationToken }),
    git: (projectId: string) => invoke(IpcChannel.projectsGit, { projectId }),
  },
  preferences: {
    get: () => invoke(IpcChannel.preferencesGet, {}),
    set: (key: string, value: unknown) => invoke(IpcChannel.preferencesSet, { key, value }),
  },
  confirmations: {
    request: (req) =>
      invoke(IpcChannel.confirmationsRequest, { action: req.action, projectId: req.projectId }),
  },
  agents: {
    list: () => invoke(IpcChannel.agentsList, {}),
  },
  simulation: {
    start: (input) =>
      invoke(IpcChannel.simulationStart, {
        projectId: input.projectId,
        mode: input.mode,
        participants: [...input.participants],
        ...(input.synthesizer !== undefined ? { synthesizer: input.synthesizer } : {}),
      }),
  },
  runs: {
    list: (projectId: string) => invoke(IpcChannel.runsList, { projectId }),
    get: (ref) => invoke(IpcChannel.runsGet, { projectId: ref.projectId, runId: ref.runId }),
    cancel: (ref) => invoke(IpcChannel.runsCancel, { projectId: ref.projectId, runId: ref.runId }),
    decide: (ref, decision) =>
      invoke(IpcChannel.runsDecide, { projectId: ref.projectId, runId: ref.runId, decision }),
    close: (ref) => invoke(IpcChannel.runsClose, { projectId: ref.projectId, runId: ref.runId }),
  },
  events: {
    subscribe: (listener: (batch: EventBatch) => void) => {
      listeners.add(listener);
      if (!requested) {
        requested = true;
        void invoke(IpcChannel.eventsSubscribe, {});
      }
      return () => {
        listeners.delete(listener);
      };
    },
  },
});

contextBridge.exposeInMainWorld('nous', api);
