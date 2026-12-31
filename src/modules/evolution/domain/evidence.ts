// RF-EVO-001, RN-012, INV-19. Proyección interna del historial, nunca una petición
// del renderer. No admite texto del proyecto, mensajes, comandos ni credenciales.
import { z } from 'zod';

const id = z.uuid().toLowerCase();
const instant = z.iso.datetime({ precision: 3 });
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const result = z.strictObject({
  id,
  projectId: id,
  runId: id,
  origin: z.literal('resultado'),
  state: z.literal('aprobada'),
  resolvedVia: z.literal('ipc_usuaria'),
  resolvedAt: instant,
});
const check = z.strictObject({
  runId: id,
  kind: z.enum(['pruebas', 'criterios']),
  state: z.literal('superada'),
  artifactSha256: hash,
});
// Incidencias resueltas durante la ejecución. La categoría sola no identifica
// una causa. No se deducen motivos a partir de mensajes libres de proveedores.
const incident = z.discriminatedUnion('category', [
  z.strictObject({ category: z.literal('E-AUTH'), cause: z.enum(['sin_sesion', 'sesion_caducada']) }),
  z.strictObject({ category: z.literal('E-RATE'), cause: z.enum(['cuota', 'frecuencia']) }),
  z.strictObject({ category: z.literal('E-TIMEOUT'), cause: z.enum(['inactividad', 'duracion']) }),
  z.strictObject({ category: z.literal('E-NET'), cause: z.enum(['conexion', 'desconexion']) }),
  z.strictObject({ category: z.literal('E-PROVIDER'), cause: z.enum(['rechazo_contenido', 'interno']) }),
]);
const step = z.strictObject({
  id,
  runId: id,
  agentId: id,
  participant: z.enum(['codex', 'claude-code']).optional(),
  ordinal: z.int().nonnegative(),
  state: z.literal('completado'),
  kind: z.enum([
    'enrutamiento',
    'ejecucion_independiente',
    'intercambio',
    'revision',
    'ronda',
    'sintesis',
    'verificacion',
  ]),
  incidents: z.array(incident).max(16),
});

const evidence = z.strictObject({
  id,
  projectId: id,
  rowVersion: z.int().nonnegative(),
  state: z.literal('completada'),
  simulated: z.literal(false),
  taskType: z.enum(['analisis', 'implementacion', 'revision', 'pruebas', 'documentacion']),
  endedAt: instant,
  verifiedAt: instant,
  verificationStatus: z.enum(['superada', 'no_aplica']),
  checks: z.array(check).max(32),
  resultApprovalId: id,
  approval: result,
  steps: z.array(step).min(1).max(32),
  commit: z
    .string()
    .regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/)
    .nullable(),
  files: z.array(z.strictObject({ runId: id, sourceId: id, sha256: hash })).max(128),
});
export type RunEvidence = z.infer<typeof evidence>;

export function verifiedRun(projectId: string, row: unknown, now: number): RunEvidence | null {
  const parsed = evidence.safeParse(row);
  if (!parsed.success) return null;
  const run = parsed.data;
  const { approval, steps, checks } = run;
  const hasChecks = checks.length > 0;
  if (
    run.projectId !== projectId ||
    approval.projectId !== projectId ||
    approval.runId !== run.id ||
    approval.id !== run.resultApprovalId ||
    approval.resolvedAt < run.endedAt ||
    run.verifiedAt < run.endedAt ||
    run.verifiedAt < approval.resolvedAt ||
    !Number.isFinite(now) ||
    Date.parse(run.verifiedAt) > now ||
    (run.verificationStatus === 'superada') !== hasChecks ||
    checks.some((item) => item.runId !== run.id) ||
    steps.some((item) => item.runId !== run.id) ||
    run.files.some((item) => item.runId !== run.id) ||
    new Set(steps.map((item) => item.id)).size !== steps.length ||
    new Set(steps.map((item) => item.ordinal)).size !== steps.length ||
    new Set(run.files.map((item) => item.sourceId)).size !== run.files.length
  )
    return null;
  steps.sort((a, b) => a.ordinal - b.ordinal);
  return run;
}
