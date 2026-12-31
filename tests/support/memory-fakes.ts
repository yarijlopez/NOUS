// Dobles en memoria de los repositorios de Memory para pruebas unitarias de Core y de la raíz de composición.
// Reproducen las garantías que importan a Core (control optimista, proyecto obligatorio, solo anexado), no SQL.
// Las pruebas de integración contra nous_test verifican los repositorios reales.
import type {
  NewTask,
  NewTransition,
  ProjectRecord,
  ProjectRepository,
  RunRecord,
  RunRepository,
  TaskRecord,
  TransitionRecord,
} from '../../src/modules/memory/public';

const ACTIVE = [
  'preparando_contexto',
  'en_ejecucion',
  'esperando_aprobacion',
  'aplicando_cambios',
  'cancelando',
];

export function memoryRunRepository(): RunRepository & {
  tasks: TaskRecord[];
  runsById: Map<string, RunRecord>;
  log: TransitionRecord[];
} {
  const tasks: TaskRecord[] = [];
  const runsById = new Map<string, RunRecord>();
  const log: TransitionRecord[] = [];
  return {
    tasks,
    runsById,
    log,
    createTaskAndRun(task: NewTask, run, first: NewTransition) {
      tasks.push({
        id: task.id,
        projectId: task.projectId,
        description: task.description,
        mode: task.mode,
        requestedParticipants: task.requestedParticipants,
        simulated: task.simulated,
        createdVia: task.createdVia,
        createdAt: task.at,
      });
      const r: RunRecord = {
        id: run.id,
        taskId: task.id,
        projectId: task.projectId,
        mode: task.mode,
        state: run.state,
        stateReason: null,
        simulated: task.simulated,
        planTemplate: run.planTemplate,
        startedAt: null,
        endedAt: null,
        rowVersion: 0,
        createdAt: task.at,
        updatedAt: task.at,
      };
      runsById.set(r.id, r);
      log.push({ runId: r.id, seq: 1, ...first });
      return Promise.resolve(r);
    },
    appendTransition(projectId, runId, expected, t, terminal) {
      const r = runsById.get(runId);
      if (!r || r.projectId !== projectId || r.rowVersion !== expected || r.state !== t.fromState)
        return Promise.resolve(null);
      const updated: RunRecord = {
        ...r,
        state: t.toState,
        stateReason: t.cause,
        rowVersion: expected + 1,
        updatedAt: t.at,
        startedAt: t.toState === 'preparando_contexto' ? (r.startedAt ?? t.at) : r.startedAt,
        endedAt: terminal ? t.at : r.endedAt,
      };
      runsById.set(runId, updated);
      log.push({ runId, seq: log.filter((x) => x.runId === runId).length + 1, ...t });
      return Promise.resolve(updated);
    },
    get: (projectId, runId) => {
      const r = runsById.get(runId);
      return Promise.resolve(r && r.projectId === projectId ? r : null);
    },
    getTask: (projectId, taskId) =>
      Promise.resolve(tasks.find((t) => t.id === taskId && t.projectId === projectId) ?? null),
    list: (projectId, limit) =>
      Promise.resolve([...runsById.values()].filter((r) => r.projectId === projectId).slice(0, limit)),
    listActive: (projectId) =>
      Promise.resolve(
        [...runsById.values()].filter((r) => r.projectId === projectId && ACTIVE.includes(r.state)),
      ),
    listActiveForRecovery: () =>
      Promise.resolve([...runsById.values()].filter((r) => ACTIVE.includes(r.state))),
    transitions: (projectId, runId) => {
      const r = runsById.get(runId);
      return Promise.resolve(r && r.projectId === projectId ? log.filter((x) => x.runId === runId) : []);
    },
  };
}

export function memoryProjectRepository(): ProjectRepository & {
  rows: Map<string, ProjectRecord>;
  runCounts: Map<string, number>;
} {
  const rows = new Map<string, ProjectRecord>();
  const runCounts = new Map<string, number>();
  const bump = (id: string, rv: number, patch: Partial<ProjectRecord>) => {
    const p = rows.get(id);
    if (!p || p.rowVersion !== rv) return Promise.resolve(null);
    const n = { ...p, ...patch, rowVersion: rv + 1 };
    rows.set(id, n);
    return Promise.resolve(n);
  };
  return {
    rows,
    runCounts,
    findByPathKey: (k) => Promise.resolve([...rows.values()].find((p) => p.pathKey === k) ?? null),
    get: (id) => Promise.resolve(rows.get(id) ?? null),
    listRegistered: () => Promise.resolve([...rows.values()].filter((p) => p.status === 'registrado')),
    insert: (p) => {
      if ([...rows.values()].some((r) => r.pathKey === p.pathKey)) return Promise.reject(new Error('unique'));
      const r: ProjectRecord = {
        id: p.id,
        name: p.name,
        canonicalPath: p.canonicalPath,
        pathKey: p.pathKey,
        status: 'registrado',
        registeredAt: p.at,
        unregisteredAt: null,
        gitRoot: null,
        gitCheckedAt: null,
        rowVersion: 0,
      };
      rows.set(r.id, r);
      return Promise.resolve(r);
    },
    reactivate: (id, rv) => bump(id, rv, { status: 'registrado', unregisteredAt: null }),
    unregister: (id, rv, at) =>
      rows.get(id)?.status === 'registrado'
        ? bump(id, rv, { status: 'desregistrado', unregisteredAt: at })
        : Promise.resolve(null),
    rename: (id, rv, name) => bump(id, rv, { name }),
    recordGitDetection: (id, gitRoot, at) => {
      const p = rows.get(id);
      if (p) rows.set(id, { ...p, gitRoot, gitCheckedAt: at });
      return Promise.resolve();
    },
    countRuns: (id) => Promise.resolve(runCounts.get(id) ?? 0),
  };
}
