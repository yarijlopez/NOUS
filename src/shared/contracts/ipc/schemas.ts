// Esquemas Zod de los canales IPC v1. Los valida main en cada mensaje, a la entrada y a la salida (RF-SENTINEL-003).
import { z } from 'zod';
import {
  VIEW_IDS,
  type AgentView,
  type EventBatch,
  type GitInfoView,
  type IssuedToken,
  type NousEvent,
  type Preferences,
  type ProjectView,
  type ProjectsList,
  type RegisterResult,
  type RunDetail,
  type RunView,
  type SystemInfo,
  type SystemStatus,
} from './channels';

const Uuid = z.uuid();
const Slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/);
const IsoDate = z.string().max(40);
const Empty = z.object({}).strict();

export const SystemGetInfoInput = Empty;

export const SystemInfoSchema = z
  .object({
    appName: z.literal('NOUS'),
    appVersion: z.string().min(1).max(40),
    contractVersion: z.number().int().positive(),
    environment: z.enum(['app', 'dev', 'test']),
    packaged: z.boolean(),
    platform: z.string().min(1).max(20),
    versions: z.object({ electron: z.string(), chrome: z.string(), node: z.string() }).strict(),
  })
  .strict() satisfies z.ZodType<SystemInfo>;

export const SystemGetStatusInput = Empty;

export const SystemStatusSchema = z
  .object({
    database: z
      .object({
        state: z.enum(['disponible', 'no_disponible', 'sin_aprovisionar', 'bloqueada']),
        detail: z.string().max(300).nullable(),
        schemaVersion: z.number().int().min(0).nullable(),
        checkedAt: IsoDate,
      })
      .strict(),
    storage: z
      .object({
        state: z.enum(['correcto', 'bajo', 'critico', 'desconocido']),
        freeBytes: z.number().min(0).nullable(),
        totalBytes: z.number().min(0).nullable(),
        checkedAt: IsoDate,
      })
      .strict(),
    audit: z
      .object({
        state: z.enum(['verificada', 'alterada', 'no_verificada', 'no_disponible']),
        rows: z.number().int().min(0),
        verifiedAt: IsoDate.nullable(),
      })
      .strict(),
    agentHost: z.object({ state: z.enum(['detenido', 'arrancando', 'listo', 'colgado', 'caido']) }).strict(),
    pollMs: z.number().int().positive(),
  })
  .strict() satisfies z.ZodType<SystemStatus>;

export const ProjectViewSchema = z
  .object({
    id: Uuid,
    name: z.string().min(1).max(200),
    path: z.string().min(1).max(32_767),
    registeredAt: IsoDate,
    gitRoot: z.string().max(32_767).nullable(),
    gitCheckedAt: IsoDate.nullable(),
  })
  .strict() satisfies z.ZodType<ProjectView>;

export const ProjectsListSchema: z.ZodType<ProjectsList> = z
  .object({ projects: z.array(ProjectViewSchema).max(10_000), activeProjectId: Uuid.nullable() })
  .strict();

export const ProjectsListInput = Empty;
export const ProjectsPickInput = Empty;
export const RegisterResultSchema = z
  .object({
    outcome: z.enum(['cancelado', 'nuevo', 'existente', 'reactivado']),
    project: ProjectViewSchema.nullable(),
  })
  .strict() satisfies z.ZodType<RegisterResult>;

export const ProjectsSelectInput = z.object({ projectId: Uuid.nullable() }).strict();
export const ProjectsRenameInput = z.object({ projectId: Uuid, name: z.string().min(1).max(500) }).strict();
export const ProjectsUnregisterInput = z
  .object({ projectId: Uuid, confirmationToken: z.string().min(16).max(200) })
  .strict();
export const ProjectIdInput = z.object({ projectId: Uuid }).strict();

export const GitInfoSchema: z.ZodType<GitInfoView> = z.union([
  z.object({ kind: z.literal('sin_repositorio') }).strict(),
  z
    .object({
      kind: z.literal('no_disponible'),
      reason: z.enum(['git_no_instalado', 'error', 'tiempo_agotado']),
    })
    .strict(),
  z
    .object({
      kind: z.literal('repositorio'),
      root: z.string().max(32_767),
      branch: z.string().max(300).nullable(),
      head: z
        .string()
        .regex(/^[0-9a-f]{40,64}$/)
        .nullable(),
      remotes: z
        .array(z.object({ name: z.string().max(200), location: z.string().max(2_000) }).strict())
        .max(100),
      tree: z.enum(['limpio', 'modificado', 'conflictos']),
      changedFiles: z.number().int().min(0),
      worktrees: z.number().int().min(0),
    })
    .strict(),
]);

/** Catálogo cerrado de preferencias de interfaz (RF-STUDIO-012). Las políticas no se configuran aquí. */
export const PREFERENCE_SCHEMAS = {
  tema: z.enum(['sistema', 'claro', 'oscuro']),
  movimiento: z.enum(['sistema', 'reducido', 'completo']),
  vista: z.enum(VIEW_IDS),
  ritmoSimulacion: z.enum(['demostracion', 'rapida']),
} as const;

export const DEFAULT_PREFERENCES: Preferences = {
  tema: 'sistema',
  movimiento: 'sistema',
  vista: 'control',
  ritmoSimulacion: 'demostracion',
};

export const PreferencesSchema = z.object(PREFERENCE_SCHEMAS).strict() satisfies z.ZodType<Preferences>;
export const PreferencesGetInput = Empty;
/** La clave se valida en el caso de uso para poder auditar los intentos sobre políticas (RF-STUDIO-008, criterio 3). */
export const PreferencesSetInput = z
  .object({
    key: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[A-Za-z0-9._-]+$/),
    value: z.unknown(),
  })
  .strict();

export const ConfirmationRequestInput = z
  .object({ action: z.literal('proyecto.desregistrar'), projectId: Uuid })
  .strict();
export const IssuedTokenSchema = z
  .object({ token: z.string().min(16).max(200), expiresAt: z.number().int() })
  .strict() satisfies z.ZodType<IssuedToken>;

export const AgentViewSchema = z
  .object({
    id: Uuid,
    slug: Slug,
    displayName: z.string().max(200),
    identityColor: z.string().max(40),
    identityLabel: z.string().max(80),
    specialization: z.string().max(200).nullable(),
    enabled: z.boolean(),
    simulated: z.boolean(),
  })
  .strict() satisfies z.ZodType<AgentView>;
export const AgentsListInput = Empty;
export const AgentsListSchema: z.ZodType<readonly AgentView[]> = z.array(AgentViewSchema).max(1_000);

const ModeEnum = z.enum(['automatico', 'manual', 'comparar', 'fusion', 'revision_cruzada', 'consejo']);
const RunStateEnum = z.enum([
  'borrador',
  'en_cola',
  'preparando_contexto',
  'en_ejecucion',
  'esperando_aprobacion',
  'aplicando_cambios',
  'cancelando',
  'interrumpida',
  'completada',
  'rechazada',
  'cancelada',
  'fallida',
]);

export const SimulationStartInput = z
  .object({
    projectId: Uuid,
    mode: ModeEnum,
    // Sin máximo de participantes en el núcleo (RN-007); el límite solo protege la frontera IPC.
    participants: z.array(Slug).min(1).max(64),
    synthesizer: Slug.optional(),
  })
  .strict();

export const RunViewSchema: z.ZodType<RunView> = z
  .object({
    id: Uuid,
    projectId: Uuid,
    mode: ModeEnum,
    state: RunStateEnum,
    simulated: z.boolean(),
    createdAt: IsoDate,
    updatedAt: IsoDate,
    endedAt: IsoDate.nullable(),
    actions: z.array(z.enum(['cancelar', 'aceptar', 'rechazar', 'cerrar'])).max(4),
  })
  .strict();
export const RunsListSchema: z.ZodType<readonly RunView[]> = z.array(RunViewSchema).max(200);

export const RunDetailSchema: z.ZodType<RunDetail> = z
  .object({
    run: RunViewSchema,
    transitions: z
      .array(
        z
          .object({
            seq: z.number().int().min(1),
            from: RunStateEnum.nullable(),
            to: RunStateEnum,
            event: z.string().max(60),
            cause: z.string().max(200),
            actor: z.enum(['usuaria', 'sistema', 'agente', 'recuperacion']),
            at: IsoDate,
          })
          .strict(),
      )
      .max(1_000),
  })
  .strict();

export const RunRefInput = z.object({ projectId: Uuid, runId: Uuid }).strict();
export const RunDecideInput = z
  .object({ projectId: Uuid, runId: Uuid, decision: z.enum(['aceptar', 'rechazar']) })
  .strict();
const RunPhaseEnum = z.enum([
  'independiente',
  'intercambio',
  'revision',
  'sintesis',
  'resultado',
  'separacion',
  'finalizada',
]);

/** Eventos main → renderer (COD-15). main valida cada evento antes de publicarlo, como las salidas de invoke. */
export const NousEventSchema: z.ZodType<NousEvent> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('run.state'), run: RunViewSchema }).strict(),
  z
    .object({
      type: z.literal('run.phase'),
      projectId: Uuid,
      runId: Uuid,
      phase: RunPhaseEnum,
      participants: z.array(Slug).max(64),
      synthesizer: Slug.nullable(),
      at: z.number().int().nonnegative(),
      expectedMs: z.number().nonnegative(),
    })
    .strict(),
  z
    .object({
      type: z.literal('agent.activity'),
      projectId: Uuid,
      runId: Uuid,
      agent: Slug,
      phase: RunPhaseEnum,
      kind: z.enum(['inicio', 'actividad', 'mensaje', 'artefacto', 'fin', 'cancelado', 'error']),
      intensity: z.number().min(0).max(1),
      text: z.string().max(500).nullable(),
      simulated: z.literal(true),
    })
    .strict(),
  z.object({ type: z.literal('system.status'), status: SystemStatusSchema }).strict(),
]);

export const EventBatchSchema: z.ZodType<EventBatch> = z
  .object({ seq: z.number().int().min(1), events: z.array(NousEventSchema).max(2_000) })
  .strict();

export const EventsSubscribeInput = Empty;
export const EventsSubscribeSchema = z.object({ subscribed: z.literal(true) }).strict();
