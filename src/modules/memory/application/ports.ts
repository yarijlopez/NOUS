// Puertos de Memory (ARCHITECTURE §16.6): un repositorio por agregado, sin repositorio genérico.
// Las consultas de datos de proyecto exigen el proyecto en la firma (RF-MEMORY-002).

export type ProjectStatus = 'registrado' | 'desregistrado';

export interface ProjectRecord {
  readonly id: string;
  readonly name: string;
  readonly canonicalPath: string;
  readonly pathKey: string;
  readonly status: ProjectStatus;
  readonly registeredAt: Date;
  readonly unregisteredAt: Date | null;
  readonly gitRoot: string | null;
  readonly gitCheckedAt: Date | null;
  readonly rowVersion: number;
}

export interface NewProject {
  readonly id: string;
  readonly name: string;
  readonly canonicalPath: string;
  readonly pathKey: string;
  readonly at: Date;
}

export interface ProjectRepository {
  findByPathKey(pathKey: string): Promise<ProjectRecord | null>;
  get(id: string): Promise<ProjectRecord | null>;
  listRegistered(): Promise<ProjectRecord[]>;
  insert(project: NewProject): Promise<ProjectRecord>;
  /** Actualizaciones con control optimista: `null` si la versión leída ya no es la vigente. */
  reactivate(id: string, rowVersion: number, at: Date): Promise<ProjectRecord | null>;
  unregister(id: string, rowVersion: number, at: Date): Promise<ProjectRecord | null>;
  rename(id: string, rowVersion: number, name: string, at: Date): Promise<ProjectRecord | null>;
  recordGitDetection(id: string, gitRoot: string | null, at: Date): Promise<void>;
  countRuns(projectId: string): Promise<number>;
}

export type SettingScope = 'global' | 'proyecto';
export type SettingUpdatedVia = 'usuaria_ipc' | 'sistema' | 'migracion';

export interface SettingRecord {
  readonly key: string;
  readonly value: unknown;
  readonly schemaVersion: number;
  readonly updatedAt: Date;
}

export interface SettingsRepository {
  getGlobal(keys: readonly string[]): Promise<SettingRecord[]>;
  setGlobal(
    key: string,
    value: unknown,
    schemaVersion: number,
    via: SettingUpdatedVia,
    at: Date,
  ): Promise<void>;
  resetGlobal(key: string): Promise<boolean>;
  getForProject(projectId: string, keys: readonly string[]): Promise<SettingRecord[]>;
  /** Actualiza todas las claves del mismo proyecto en una sola operación atómica. */
  setProjectBatch(
    projectId: string,
    entries: readonly Pick<SettingRecord, 'key' | 'value' | 'schemaVersion'>[],
    via: SettingUpdatedVia,
    at: Date,
  ): Promise<void>;
  setForProject(
    projectId: string,
    key: string,
    value: unknown,
    schemaVersion: number,
    via: SettingUpdatedVia,
    at: Date,
  ): Promise<void>;
}

export interface AgentRecord {
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly provider: string;
  readonly adapterKind: string;
  readonly adapterVersion: string | null;
  readonly identityColor: string;
  readonly identityIcon: string;
  readonly identityLabel: string;
  readonly specialization: string | null;
  readonly enabled: boolean;
  readonly simulated: boolean;
}

export interface AgentRepository {
  list(): Promise<AgentRecord[]>;
  get(id: string): Promise<AgentRecord | null>;
  /** Inserta o actualiza por `slug`; nunca elimina (RF-NEXUS-014). */
  upsertBySlug(agent: Omit<AgentRecord, 'id'> & { readonly id: string }, at: Date): Promise<AgentRecord>;
}

export type TaskCreatedVia = 'usuaria_ipc' | 'prueba' | 'demostracion';

export interface NewTask {
  readonly id: string;
  readonly projectId: string;
  readonly description: string;
  readonly mode: string;
  readonly requestedParticipants: unknown;
  readonly constraints: unknown;
  readonly effectiveBudget: unknown;
  readonly simulated: boolean;
  readonly createdVia: TaskCreatedVia;
  readonly at: Date;
}

export interface RunRecord {
  readonly id: string;
  readonly taskId: string;
  readonly projectId: string;
  readonly mode: string;
  readonly state: string;
  readonly stateReason: string | null;
  readonly simulated: boolean;
  readonly planTemplate: string | null;
  readonly startedAt: Date | null;
  readonly endedAt: Date | null;
  readonly rowVersion: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface TransitionRecord {
  readonly runId: string;
  readonly seq: number;
  readonly fromState: string | null;
  readonly toState: string;
  readonly eventType: string;
  readonly cause: string;
  readonly actor: 'usuaria' | 'sistema' | 'agente' | 'recuperacion';
  readonly actorRef: string | null;
  readonly at: Date;
}

export interface NewTransition {
  readonly fromState: string | null;
  readonly toState: string;
  readonly eventType: string;
  readonly cause: string;
  readonly actor: TransitionRecord['actor'];
  readonly actorRef: string | null;
  readonly at: Date;
}

export interface TaskRecord {
  readonly id: string;
  readonly projectId: string;
  readonly description: string;
  readonly mode: string;
  readonly requestedParticipants: unknown;
  readonly simulated: boolean;
  readonly createdVia: TaskCreatedVia;
  readonly createdAt: Date;
}

export interface RunRepository {
  /** Crea tarea, ejecución y su primera transición en una sola transacción. */
  createTaskAndRun(
    task: NewTask,
    run: { readonly id: string; readonly state: string; readonly planTemplate: string },
    first: NewTransition,
  ): Promise<RunRecord>;
  /**
   * Persiste una transición y el nuevo estado de forma atómica, condicionada a la versión leída.
   * Devuelve `null` si la versión ya no es la vigente (evento duplicado o concurrente).
   */
  appendTransition(
    projectId: string,
    runId: string,
    expectedRowVersion: number,
    transition: NewTransition,
    terminal: boolean,
  ): Promise<RunRecord | null>;
  get(projectId: string, runId: string): Promise<RunRecord | null>;
  getTask(projectId: string, taskId: string): Promise<TaskRecord | null>;
  list(projectId: string, limit: number): Promise<RunRecord[]>;
  listActive(projectId: string): Promise<RunRecord[]>;
  /** Solo para RecoveryService al arrancar: ejecuciones activas de todos los proyectos (ARCHITECTURE §14.5). */
  listActiveForRecovery(): Promise<RunRecord[]>;
  transitions(projectId: string, runId: string): Promise<TransitionRecord[]>;
}

export interface AuditRow {
  readonly seq: number;
  readonly at: Date;
  readonly actor: 'usuaria' | 'sistema' | 'planificador' | 'agente';
  readonly actorRef: string | null;
  readonly action: string;
  readonly projectRef: string | null;
  readonly objectKind: string | null;
  readonly objectRef: string | null;
  readonly details: Record<string, unknown>;
  readonly prevHash: string | null;
  readonly hash: string;
}

export interface AuditRepository {
  /**
   * Añade una fila al final de la cadena. Serializa a los escritores y entrega el último eslabón a `build`,
   * que calcula la fila completa con su hash.
   */
  append(
    build: (last: { readonly seq: number; readonly hash: string } | null) => AuditRow,
  ): Promise<AuditRow>;
  /** Lectura en orden de secuencia, por bloques, para verificar la cadena. */
  readChain(afterSeq: number, limit: number): Promise<AuditRow[]>;
  recent(limit: number): Promise<AuditRow[]>;
}

export interface MemoryHealth {
  ping(): Promise<boolean>;
}
