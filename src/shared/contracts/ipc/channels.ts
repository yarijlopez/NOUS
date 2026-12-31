// Nombres de los canales IPC v1 y forma de `window.nous`. Sin Zod: el preload lo importa y debe
// quedar autocontenido en el sandbox (ARCHITECTURE §12.2). Los esquemas que valida main están en schemas.ts.
import type { PatchReviewApi } from './patch-review';
import type { BudgetApi } from './project-budget';
import type { NotesApi } from './notes';
import type { ConsultationApi } from './consultations';
import type { TerminalApi } from './terminal';
import type { Result } from '../../kernel/result';

export const IPC_CONTRACT_VERSION = 1;

export const IpcChannel = {
  terminalCatalog: 'terminal.catalog',
  terminalOpen: 'terminal.open',
  terminalClose: 'terminal.close',
  patchPreview: 'patchReview.preview',
  patchExport: 'patchReview.exportSelection',
  patchCopyConfirm: 'patchReview.confirmCopy',
  patchCopyApply: 'patchReview.applyCopy',
  patchCopyLatest: 'patchReview.latestCopy',
  patchCopyCheck: 'patchReview.checkCopy',
  budgetGet: 'budget.get',
  budgetSet: 'budget.set',
  notesList: 'notes.list',
  notesLearning: 'notes.learning',
  notesChoices: 'notes.choices',
  notesChange: 'notes.change',
  consultStatus: 'consult.status',
  consultLogin: 'consult.login',
  consultCancelLogin: 'consult.cancelLogin',
  consultHistory: 'consult.history',
  consultCloseInterrupted: 'consult.closeInterrupted',
  consultPreview: 'consult.preview',
  consultConfirm: 'consult.confirm',
  consultSubmit: 'consult.submit',
  consultCancel: 'consult.cancel',
  backupCreate: 'backup.create',
  systemGetInfo: 'system.getInfo',
  systemGetStatus: 'system.getStatus',
  projectsList: 'projects.list',
  projectsPickAndRegister: 'projects.pickAndRegister',
  projectsSelect: 'projects.select',
  projectsRename: 'projects.rename',
  projectsUnregister: 'projects.unregister',
  projectsGit: 'projects.git',
  preferencesGet: 'preferences.get',
  preferencesSet: 'preferences.set',
  confirmationsRequest: 'confirmations.request',
  agentsList: 'agents.list',
  simulationStart: 'simulation.start',
  runsList: 'runs.list',
  runsGet: 'runs.get',
  runsCancel: 'runs.cancel',
  runsDecide: 'runs.decide',
  runsClose: 'runs.close',
  eventsSubscribe: 'events.subscribe',
} as const;

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel];

/** Canal por el que main entrega al preload el MessagePort de la suscripción de eventos. */
export const EVENTS_PORT_CHANNEL = 'nous:eventos';

export type NousEnvironmentName = 'app' | 'dev' | 'test';

export interface SystemInfo {
  readonly appName: 'NOUS';
  readonly appVersion: string;
  readonly contractVersion: number;
  readonly environment: NousEnvironmentName;
  readonly packaged: boolean;
  readonly platform: string;
  readonly versions: { readonly electron: string; readonly chrome: string; readonly node: string };
}

export type DatabaseState = 'disponible' | 'no_disponible' | 'sin_aprovisionar' | 'bloqueada';
export type StorageState = 'correcto' | 'bajo' | 'critico' | 'desconocido';
export type AuditState = 'verificada' | 'alterada' | 'no_verificada' | 'no_disponible';
export type HostStateName = 'detenido' | 'arrancando' | 'listo' | 'colgado' | 'caido';

export interface SystemStatus {
  readonly database: {
    readonly state: DatabaseState;
    readonly detail: string | null;
    readonly schemaVersion: number | null;
    readonly checkedAt: string;
  };
  readonly storage: {
    readonly state: StorageState;
    readonly freeBytes: number | null;
    readonly totalBytes: number | null;
    readonly checkedAt: string;
  };
  readonly audit: { readonly state: AuditState; readonly rows: number; readonly verifiedAt: string | null };
  readonly agentHost: { readonly state: HostStateName };
  /** Intervalo de sondeo de los indicadores (RF-STUDIO-011, criterio 4). */
  readonly pollMs: number;
}

export interface ProjectView {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly registeredAt: string;
  readonly gitRoot: string | null;
  readonly gitCheckedAt: string | null;
}

export interface ProjectsList {
  readonly projects: readonly ProjectView[];
  readonly activeProjectId: string | null;
}

export interface RegisterResult {
  readonly outcome: 'cancelado' | 'nuevo' | 'existente' | 'reactivado';
  readonly project: ProjectView | null;
}

export type GitInfoView =
  | { readonly kind: 'sin_repositorio' }
  | { readonly kind: 'no_disponible'; readonly reason: 'git_no_instalado' | 'error' | 'tiempo_agotado' }
  | {
      readonly kind: 'repositorio';
      readonly root: string;
      readonly branch: string | null;
      readonly head: string | null;
      readonly remotes: readonly { readonly name: string; readonly location: string }[];
      readonly tree: 'limpio' | 'modificado' | 'conflictos';
      readonly changedFiles: number;
      readonly worktrees: number;
    };

export const VIEW_IDS = [
  'control',
  'proyectos',
  'terminal',
  'agentes',
  'flujos',
  'skills',
  'historial',
  'configuracion',
] as const;
export type ViewId = (typeof VIEW_IDS)[number];

export interface Preferences {
  readonly tema: 'sistema' | 'claro' | 'oscuro';
  readonly movimiento: 'sistema' | 'reducido' | 'completo';
  readonly vista: ViewId;
  readonly ritmoSimulacion: 'demostracion' | 'rapida';
}
export type PreferenceKey = keyof Preferences;

export interface SetPreferenceInput {
  readonly key: string;
  readonly value: unknown;
}

export type SensitiveActionId = 'proyecto.desregistrar';

export interface ConfirmationRequest {
  readonly action: SensitiveActionId;
  readonly projectId: string;
}

export interface IssuedToken {
  readonly token: string;
  readonly expiresAt: number;
}

export interface AgentView {
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly identityColor: string;
  readonly identityLabel: string;
  readonly specialization: string | null;
  readonly enabled: boolean;
  readonly simulated: boolean;
}

export type ModeId = 'automatico' | 'manual' | 'comparar' | 'fusion' | 'revision_cruzada' | 'consejo';

export interface SimulationStartInput {
  readonly projectId: string;
  readonly mode: ModeId;
  readonly participants: readonly string[];
  readonly synthesizer?: string;
}

export type RunStateName =
  | 'borrador'
  | 'en_cola'
  | 'preparando_contexto'
  | 'en_ejecucion'
  | 'esperando_aprobacion'
  | 'aplicando_cambios'
  | 'cancelando'
  | 'interrumpida'
  | 'completada'
  | 'rechazada'
  | 'cancelada'
  | 'fallida';

export type RunAction = 'cancelar' | 'aceptar' | 'rechazar' | 'cerrar';

export interface RunView {
  readonly id: string;
  readonly projectId: string;
  readonly mode: ModeId;
  readonly state: RunStateName;
  readonly simulated: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly endedAt: string | null;
  /** Acciones que la usuaria puede pedir en el estado actual; la interfaz no ofrece otras. */
  readonly actions: readonly RunAction[];
}

export interface TransitionView {
  readonly seq: number;
  readonly from: RunStateName | null;
  readonly to: RunStateName;
  readonly event: string;
  readonly cause: string;
  readonly actor: 'usuaria' | 'sistema' | 'agente' | 'recuperacion';
  readonly at: string;
}

export interface RunDetail {
  readonly run: RunView;
  readonly transitions: readonly TransitionView[];
}

export interface RunRef {
  readonly projectId: string;
  readonly runId: string;
}

export type RunPhaseName =
  'independiente' | 'intercambio' | 'revision' | 'sintesis' | 'resultado' | 'separacion' | 'finalizada';

/** Eventos que main publica por la suscripción. Todos proceden de hechos reales de main (MAP-13). */
export type NousEvent =
  | { readonly type: 'run.state'; readonly run: RunView }
  | {
      readonly type: 'run.phase';
      readonly projectId: string;
      readonly runId: string;
      readonly phase: RunPhaseName;
      readonly participants: readonly string[];
      readonly synthesizer: string | null;
      readonly at: number;
      readonly expectedMs: number;
    }
  | {
      readonly type: 'agent.activity';
      readonly projectId: string;
      readonly runId: string;
      readonly agent: string;
      readonly phase: RunPhaseName;
      readonly kind: 'inicio' | 'actividad' | 'mensaje' | 'artefacto' | 'fin' | 'cancelado' | 'error';
      readonly intensity: number;
      readonly text: string | null;
      readonly simulated: true;
    }
  | { readonly type: 'system.status'; readonly status: SystemStatus };

export interface EventBatch {
  readonly seq: number;
  readonly events: readonly NousEvent[];
}

/** API expuesta al renderer por el preload: una función por operación del contrato. */
export interface NousApi {
  readonly backup: {
    create: () => Promise<
      Result<{ fileName: string; bytes: number; sha256: string; createdAt: string; verified: false } | null>
    >;
  };
  readonly patchReview: PatchReviewApi;
  readonly budget: BudgetApi;
  readonly notes: NotesApi;
  readonly consult: ConsultationApi;
  readonly terminal: TerminalApi;
  readonly contractVersion: number;
  readonly system: {
    readonly getInfo: () => Promise<Result<SystemInfo>>;
    readonly getStatus: () => Promise<Result<SystemStatus>>;
  };
  readonly projects: {
    readonly list: () => Promise<Result<ProjectsList>>;
    readonly pickAndRegister: () => Promise<Result<RegisterResult>>;
    readonly select: (projectId: string | null) => Promise<Result<ProjectsList>>;
    readonly rename: (projectId: string, name: string) => Promise<Result<ProjectView>>;
    readonly unregister: (projectId: string, confirmationToken: string) => Promise<Result<ProjectsList>>;
    readonly git: (projectId: string) => Promise<Result<GitInfoView>>;
  };
  readonly preferences: {
    readonly get: () => Promise<Result<Preferences>>;
    readonly set: (key: string, value: unknown) => Promise<Result<Preferences>>;
  };
  readonly confirmations: {
    readonly request: (req: ConfirmationRequest) => Promise<Result<IssuedToken>>;
  };
  readonly agents: {
    readonly list: () => Promise<Result<readonly AgentView[]>>;
  };
  readonly simulation: {
    readonly start: (input: SimulationStartInput) => Promise<Result<RunView>>;
  };
  readonly runs: {
    readonly list: (projectId: string) => Promise<Result<readonly RunView[]>>;
    readonly get: (ref: RunRef) => Promise<Result<RunDetail>>;
    readonly cancel: (ref: RunRef) => Promise<Result<RunView>>;
    readonly decide: (ref: RunRef, decision: 'aceptar' | 'rechazar') => Promise<Result<RunView>>;
    readonly close: (ref: RunRef) => Promise<Result<RunView>>;
  };
  readonly events: {
    /** Se suscribe a los eventos de main; devuelve la función para cancelar la suscripción. */
    readonly subscribe: (listener: (batch: EventBatch) => void) => () => void;
  };
}
