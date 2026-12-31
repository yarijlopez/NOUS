// Servicios de main compartidos entre la raíz de composición y los canales IPC, sin dependencias circulares.
import {
  allowedEvents,
  isRunState,
  type ProjectRegistry,
  type RunService,
  type SimulationOrchestrator,
} from '../../modules/core/public';
import type { MemoryHandle, RunRecord } from '../../modules/memory/public';
import type { AgentHostClient, AgentRegistry } from '../../modules/nexus/public';
import type { AuditRecordInput, AuditService, ConfirmationService } from '../../modules/sentinel/public';
import type { DatabaseState, RunAction, RunView, SystemStatus } from '../../shared/contracts/ipc/channels';
import type { EnvironmentSelection } from './environment';
import type { EventHub } from './services/event-hub';
import type { PatchSource } from './services/patch-base';
import type { PreferencesService } from './services/preferences';

export interface CoreServices {
  readonly patchBase: PatchSource;
  readonly memory: MemoryHandle;
  readonly auditService: AuditService;
  readonly projects: ProjectRegistry;
  readonly runs: RunService;
  readonly orchestrator: SimulationOrchestrator;
  readonly agents: AgentRegistry;
  readonly preferences: PreferencesService;
}

export interface Runtime {
  readonly environment: EnvironmentSelection;
  readonly events: EventHub;
  readonly confirmations: ConfirmationService;
  readonly host: AgentHostClient;
  /** Se resuelve cuando termina el arranque (con o sin base de datos). */
  readonly booted: Promise<void>;
  core(): CoreServices | null;
  dbProblem(): { readonly state: DatabaseState; readonly detail: string | null };
  audit(entry: AuditRecordInput): Promise<void>;
  status(): Promise<SystemStatus>;
  ensureHost(): Promise<boolean>;
  simulationSeed(): number;
  toRunView(r: RunRecord): RunView;
  log(level: 'info' | 'warn' | 'error', event: string, data?: Record<string, unknown>): void;
}

export function runActions(state: string): RunAction[] {
  if (!isRunState(state)) return [];
  const ev = new Set(allowedEvents(state));
  const out: RunAction[] = [];
  if (ev.has('aprobar_sin_cambios')) out.push('aceptar');
  if (ev.has('rechazar_resultado')) out.push('rechazar');
  if (ev.has('cancelar')) out.push('cancelar');
  if (ev.has('cerrar')) out.push('cerrar');
  return out;
}

export const toRunView = (r: RunRecord): RunView => ({
  id: r.id,
  projectId: r.projectId,
  mode: r.mode as RunView['mode'],
  state: r.state as RunView['state'],
  simulated: r.simulated,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
  endedAt: r.endedAt?.toISOString() ?? null,
  actions: runActions(r.state),
});
