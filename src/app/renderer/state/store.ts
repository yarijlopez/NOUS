// Store de Studio (ARCHITECTURE §23.2) con useSyncExternalStore. El estado de ejecuciones y proyectos procede siempre
// de main (respuestas y eventos); el renderer no lo anticipa. Solo las preferencias de interfaz se aplican al instante
// y después se persisten (RF-STUDIO-012); si la base no está disponible, se avisa y se guardan cuando vuelve.
import { useSyncExternalStore } from 'react';
import type {
  AgentView,
  EventBatch,
  ModeId,
  NousEvent,
  Preferences,
  ProjectsList,
  RunDetail,
  RunPhaseName,
  RunView,
  SystemInfo,
  SystemStatus,
  ViewId,
} from '../../../shared/contracts/ipc/channels';
import type { AppError, Result } from '../../../shared/kernel/result';
import { t } from '../i18n/es';

export const DEFAULT_PREFERENCES: Preferences = {
  tema: 'sistema',
  movimiento: 'sistema',
  vista: 'control',
  ritmoSimulacion: 'demostracion',
};

export interface RunLive {
  readonly phase: RunPhaseName | null;
  readonly participants: readonly string[];
  readonly synthesizer: string | null;
  readonly mixMs: number;
  readonly separateMs: number;
}

export interface AgentLive {
  readonly busy: boolean;
  readonly lastText: string | null;
}

export interface LogLine {
  readonly id: number;
  readonly agent: string;
  readonly phase: string;
  readonly kind: string;
  readonly text: string;
}

export interface Notice {
  readonly kind: 'error' | 'info';
  readonly text: string;
  readonly code?: string;
}

export interface AppState {
  readonly info: SystemInfo | null;
  readonly status: SystemStatus | null;
  readonly prefs: Preferences;
  readonly prefsPersisted: boolean;
  readonly projects: ProjectsList | null;
  // Una respuesta fallida debe ocultar el contexto dudoso, sin desmontar una consola viva.
  readonly terminalProjects: ProjectsList | null;
  readonly projectsError: AppError | null;
  readonly agents: readonly AgentView[];
  readonly runs: readonly RunView[];
  readonly currentRunId: string | null;
  readonly runDetail: RunDetail | null;
  readonly live: Readonly<Record<string, RunLive>>;
  readonly agentLive: Readonly<Record<string, AgentLive>>;
  readonly log: readonly LogLine[];
  readonly notice: Notice | null;
  readonly busy: boolean;
}

const initial: AppState = {
  info: null,
  status: null,
  prefs: DEFAULT_PREFERENCES,
  prefsPersisted: false,
  projects: null,
  terminalProjects: null,
  projectsError: null,
  agents: [],
  runs: [],
  currentRunId: null,
  runDetail: null,
  live: {},
  agentLive: {},
  log: [],
  notice: null,
  busy: false,
};

let state: AppState = initial;
const listeners = new Set<() => void>();
let logSeq = 0;

function set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)): void {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  for (const l of listeners) l();
}

export const store = {
  get: (): AppState => state,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(state));
}

const api = () => window.nous;

/** Mensaje accionable a partir del código E-* (ARCHITECTURE §23.5). */
function fromError(e: AppError): Notice {
  return { kind: 'error', text: e.message, code: e.code };
}

function report<T>(r: Result<T>): T | null {
  if (r.ok) return r.value;
  set({ notice: fromError(r.error) });
  return null;
}

export const clearNotice = () => set({ notice: null });

const activeProjectId = () => state.projects?.activeProjectId ?? null;
const TERMINAL: ReadonlySet<string> = new Set(['completada', 'rechazada', 'cancelada', 'fallida']);
const SIM_PARTICIPANT_KINDS: Record<string, AgentLive['busy']> = {
  inicio: true,
  actividad: true,
  mensaje: true,
  artefacto: true,
  fin: false,
  cancelado: false,
  error: false,
};

function upsertRun(runs: readonly RunView[], run: RunView): RunView[] {
  const others = runs.filter((r) => r.id !== run.id);
  return [run, ...others].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

function applyEvent(s: AppState, e: NousEvent, patch: Mutable<Partial<AppState>>): void {
  const cur = { ...s, ...patch };
  switch (e.type) {
    case 'system.status':
      patch.status = e.status;
      return;
    case 'run.state': {
      // Solo el proyecto activo muestra ejecuciones (RF-STUDIO-009).
      if (e.run.projectId !== activeProjectId()) return;
      patch.runs = upsertRun(cur.runs, e.run);
      if (cur.runDetail?.run.id === e.run.id) patch.runDetail = { ...cur.runDetail, run: e.run };
      if (
        TERMINAL.has(e.run.state) ||
        e.run.state === 'esperando_aprobacion' ||
        e.run.state === 'interrumpida'
      ) {
        const idle: Record<string, AgentLive> = {};
        for (const [k, v] of Object.entries(cur.agentLive)) idle[k] = { ...v, busy: false };
        patch.agentLive = idle;
      }
      return;
    }
    case 'run.phase': {
      if (e.projectId !== activeProjectId()) return;
      const prev = cur.live[e.runId];
      const mixMs = e.phase === 'sintesis' ? Math.round(e.expectedMs * 0.75) : (prev?.mixMs ?? 12_000);
      const separateMs =
        e.phase === 'separacion'
          ? e.expectedMs
          : e.phase === 'sintesis'
            ? mixMs
            : (prev?.separateMs ?? mixMs);
      patch.live = {
        ...cur.live,
        [e.runId]: {
          phase: e.phase,
          participants: e.participants,
          synthesizer: e.synthesizer,
          mixMs,
          separateMs,
        },
      };
      return;
    }
    case 'agent.activity': {
      if (e.projectId !== activeProjectId()) return;
      const busy = SIM_PARTICIPANT_KINDS[e.kind] ?? false;
      patch.agentLive = {
        ...cur.agentLive,
        [e.agent]: { busy, lastText: e.text ?? cur.agentLive[e.agent]?.lastText ?? null },
      };
      if (e.runId === cur.currentRunId && e.text && (e.kind === 'mensaje' || e.kind === 'actividad')) {
        const line: LogLine = { id: ++logSeq, agent: e.agent, phase: e.phase, kind: e.kind, text: e.text };
        patch.log = [...cur.log, line].slice(-200);
      }
      return;
    }
  }
}

/* Número del último lote recibido. main deja un hueco en la secuencia cuando descarta un evento (secreto, inválido o
 * cola llena): ante un hueco se vuelve a consultar el estado autoritativo por IPC (ARCHITECTURE §12.2).
 * Las consultas se agrupan y se espacian:
 * - una en curso como mucho, y otra después solo si hubo huecos tras emitirla;
 * - al menos RESYNC_MIN_MS entre dos, para no agotar las 10 por segundo de runs.list bajo saturación;
 * - un E-RATE se reintenta, y los demás errores esperan a la siguiente pérdida. */
const RESYNC_MIN_MS = 250;
let lastSeq = 0;
let resyncPending = false;
let resyncInFlight = false;
let resyncTimer: ReturnType<typeof setTimeout> | null = null;
let resyncLast = Number.NEGATIVE_INFINITY;

function resync(): void {
  resyncPending = true;
  scheduleResync();
}

function scheduleResync(): void {
  if (resyncTimer || resyncInFlight || !resyncPending) return;
  resyncTimer = setTimeout(
    () => {
      resyncTimer = null;
      resyncPending = false;
      resyncInFlight = true;
      resyncLast = Date.now();
      // Se libera también si la promesa de IPC se rechaza: si no, ningún hueco posterior se resincronizaría.
      const done = (retry: boolean) => {
        resyncInFlight = false;
        if (retry) resyncPending = true;
        scheduleResync();
      };
      actions.refreshRuns().then(
        (code) => done(code === 'E-RATE'),
        () => done(false),
      );
    },
    Math.max(0, resyncLast + RESYNC_MIN_MS - Date.now()),
  );
}

function onBatch(batch: EventBatch): void {
  // Cada suscripción empieza en 1: cualquier otro valor, también en el primer lote, indica eventos perdidos.
  const gap = batch.seq !== lastSeq + 1;
  lastSeq = batch.seq;
  if (gap) resync();
  const patch: Mutable<Partial<AppState>> = {};
  const previous = state.status?.database.state;
  for (const e of batch.events) applyEvent(state, e, patch);
  if (Object.keys(patch).length > 0) set(patch);
  // PostgreSQL responde de nuevo: se pide lo que no se pudo leer o guardar (RF-SENTINEL-016, criterio 2).
  if (patch.status?.database.state === 'disponible') {
    schedulePrefs();
    const restored = previous !== undefined && previous !== 'disponible';
    if (restored || !prefsLoaded || state.projectsError || state.agents.length === 0 || runsUnread)
      void actions.sync();
  }
  // Un cambio de estado de la ejecución visible recarga su historial de transiciones desde main.
  const current = state.currentRunId;
  if (current && batch.events.some((e) => e.type === 'run.state' && e.run.id === current))
    void actions.loadRun(current);
}

let unsubscribe: (() => void) | null = null;

/** Las preferencias de interfaz se aplican al instante y se persisten agrupadas por clave (siempre el último valor):
 * la primera escritura sale enseguida y las siguientes, de una en una y como mucho una cada 150 ms. Así una ráfaga
 * (navegar deprisa, flechas en un grupo de opciones) no agota el límite de frecuencia del canal; un E-RATE se reintenta
 * sin avisar y los demás errores sí se notifican. */
const PREF_FLUSH_MS = 150;
const PREF_RETRY_MS = 400;
const dirtyPrefs = new Set<keyof Preferences>();
let prefTimer: ReturnType<typeof setTimeout> | null = null;
let prefFlushing = false;
let prefLastFlush = 0;
/* Claves que la usuaria cambia antes de que lleguen las preferencias guardadas (preferences.get espera al arranque de
 * la base): prevalecen sobre las cargadas, para que navegar en el primer segundo no se deshaga solo. */
const touchedPrefs = new Set<keyof Preferences>();
let prefsLoaded = false;

function keepTouched(loaded: Preferences, local: Preferences): Preferences {
  const kept = Object.fromEntries([...touchedPrefs].map((k) => [k, local[k]])) as Partial<Preferences>;
  return { ...loaded, ...kept };
}

function schedulePrefs(delay = Math.max(0, PREF_FLUSH_MS - (Date.now() - prefLastFlush))): void {
  if (prefTimer || prefFlushing || dirtyPrefs.size === 0) return;
  prefTimer = setTimeout(() => void flushPrefs(), delay);
}

async function flushPrefs(): Promise<void> {
  prefTimer = null;
  const key = dirtyPrefs.values().next().value;
  if (key === undefined) return;
  prefFlushing = true;
  prefLastFlush = Date.now();
  dirtyPrefs.delete(key);
  let limited = false;
  let unavailable = false;
  try {
    const r = await api().preferences.set(key, state.prefs[key]);
    if (r.ok) set({ prefsPersisted: true });
    else if (r.error.code === 'E-DB') {
      // Se guarda cuando la base vuelva a responder, salvo que entretanto haya cambiado otra vez.
      dirtyPrefs.add(key);
      unavailable = true;
      set({ prefsPersisted: false });
    } else if (r.error.code === 'E-RATE') {
      dirtyPrefs.add(key);
      limited = true;
    } else set({ notice: fromError(r.error) });
  } finally {
    prefFlushing = false;
  }
  if (!unavailable) schedulePrefs(limited ? PREF_RETRY_MS : undefined);
}

/* init() en curso: StrictMode (desarrollo) monta dos veces y dos lecturas solapadas de las preferencias podrían
 * deshacer un cambio de la usuaria (revisión GIT-07, 10). */
let initializing: Promise<void> | null = null;
let syncing: Promise<void> | null = null;
/* La base no respondió al pedir las ejecuciones o su detalle: se piden de nuevo cuando vuelve. */
let runsUnread = false;
/* Generación de las consultas de ejecuciones y de detalle: solo se aplica la respuesta de la petición más reciente,
 * y cambiar de proyecto invalida las que estén en curso (A → B → A incluido; revisión GIT-07, 2). */
let runsGen = 0;
let detailGen = 0;
// Época de la lista de proyectos: una selección o un desregistro la incrementan al pedirse y al responder. Una lista
// pedida antes de que terminara la última de esas órdenes puede reflejar el proyecto activo anterior y se descarta.
let projectsEpoch = 0;

/** Contexto visible de un proyecto: cambiar de proyecto lo vacía e invalida las consultas en curso (RF-STUDIO-009). */
const EMPTY_RUN_CONTEXT = {
  runs: [],
  currentRunId: null,
  runDetail: null,
  live: {},
  agentLive: {},
  log: [],
} as const;

/**
 * Proyecto al que pertenece el contexto de ejecuciones visible: el activo de la última lista aplicada o selección, porque
 * desde ese momento se incorporan sus eventos, y el de la última carga de ejecuciones. undefined antes de la primera.
 */
let contextProjectId: string | null | undefined;

/**
 * Aplica una lista de proyectos. Si su proyecto activo no es el del contexto de ejecuciones cargado (por ejemplo, la
 * lista que se recupera tras una orden fallida que main sí guardó, aunque entre medias otra lista haya fallado),
 * también vacía el contexto del anterior. Devuelve si cambió.
 */
function applyProjects(next: NonNullable<AppState['projects']>, extra: Partial<AppState> = {}): boolean {
  const changed = contextProjectId !== undefined && contextProjectId !== next.activeProjectId;
  contextProjectId = next.activeProjectId;
  if (changed) {
    runsGen++;
    detailGen++;
  }
  set({ projects: next, terminalProjects: next, ...extra, ...(changed ? EMPTY_RUN_CONTEXT : {}) });
  return changed;
}

export const actions = {
  init(): Promise<void> {
    initializing ??= actions.load();
    return initializing;
  },

  async load(): Promise<void> {
    unsubscribe ??= api().events.subscribe(onBatch);
    const info = await api().system.getInfo();
    if (info.ok) set({ info: info.value });
    await actions.sync();
  },

  /** Lee todo lo que depende de la base: al iniciar y cuando PostgreSQL vuelve a responder. */
  sync(): Promise<void> {
    syncing ??= actions.readAll().finally(() => (syncing = null));
    return syncing;
  },

  async readAll(): Promise<void> {
    if (!prefsLoaded) {
      const prefs = await api().preferences.get();
      if (prefs.ok) {
        set((st) => ({ prefs: keepTouched(prefs.value, st.prefs), prefsPersisted: true }));
        prefsLoaded = true;
        touchedPrefs.clear();
      }
    }
    await Promise.all([actions.refreshStatus(), actions.refreshProjects(), actions.refreshAgents()]);
    runsUnread = false;
    await actions.refreshRuns();
  },

  async refreshStatus(): Promise<void> {
    const r = await api().system.getStatus();
    if (r.ok) set({ status: r.value });
  },

  async refreshAgents(): Promise<void> {
    const r = await api().agents.list();
    if (r.ok) set({ agents: r.value });
  },

  async refreshProjects(): Promise<void> {
    const epoch = projectsEpoch;
    const r = await api().projects.list();
    if (epoch !== projectsEpoch) return;
    // Un fallo de lectura no confirma un cambio de proyecto ni debe cerrar su terminal.
    if (!r.ok) return set({ projects: null, projectsError: r.error });
    if (applyProjects(r.value, { projectsError: null })) await actions.refreshRuns();
  },

  /** Recarga las ejecuciones del proyecto activo y su detalle. Devuelve el código de error de runs.list o runs.get. */
  async refreshRuns(): Promise<AppError['code'] | null> {
    const id = activeProjectId();
    contextProjectId = id;
    if (!id) {
      set({ runs: [], currentRunId: null, runDetail: null, log: [] });
      return null;
    }
    const gen = ++runsGen;
    const r = await api().runs.list(id);
    if (!r.ok) {
      runsUnread ||= r.error.code === 'E-DB';
      return r.error.code;
    }
    // Una respuesta superada por otra consulta o por un cambio de proyecto se descarta (RF-STUDIO-009).
    if (gen !== runsGen || activeProjectId() !== id) return null;
    const runs = r.value;
    const current = runs.find((x) => !TERMINAL.has(x.state)) ?? runs[0] ?? null;
    set({ runs, currentRunId: current?.id ?? null });
    return current ? actions.loadRun(current.id) : null;
  },

  /** Carga el detalle de una ejecución. Devuelve el código de error de runs.get, o null. */
  async loadRun(runId: string): Promise<AppError['code'] | null> {
    const projectId = activeProjectId();
    if (!projectId) return null;
    const gen = ++detailGen;
    const r = await api().runs.get({ projectId, runId });
    if (!r.ok) {
      runsUnread ||= r.error.code === 'E-DB';
      return r.error.code;
    }
    if (gen === detailGen && activeProjectId() === projectId)
      set((s) => ({ runDetail: r.value, currentRunId: runId, log: s.currentRunId === runId ? s.log : [] }));
    return null;
  },

  setPref<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
    set((st) => ({ prefs: { ...st.prefs, [key]: value } }));
    if (!prefsLoaded) touchedPrefs.add(key);
    dirtyPrefs.add(key);
    schedulePrefs();
  },

  setView(view: ViewId): void {
    actions.setPref('vista', view);
  },

  async registerProject(): Promise<void> {
    set({ busy: true });
    const r = await api().projects.pickAndRegister();
    set({ busy: false });
    const v = report(r);
    if (!v || v.outcome === 'cancelado') return;
    set({
      notice: {
        kind: 'info',
        text:
          v.outcome === 'existente'
            ? t('proyectos.aviso.existente', { nombre: v.project?.name ?? '' })
            : v.outcome === 'reactivado'
              ? t('proyectos.aviso.reactivado', { nombre: v.project?.name ?? '' })
              : t('proyectos.aviso.registrado', { nombre: v.project?.name ?? '' }),
      },
    });
    await actions.refreshProjects();
    await actions.refreshRuns();
  },

  async selectProject(projectId: string | null): Promise<void> {
    projectsEpoch++;
    const r = await api().projects.select(projectId);
    projectsEpoch++;
    const v = report(r);
    // Si la orden falla, no trae lista: se vuelve a pedir la que la época pudo descartar mientras tanto.
    if (!v) return actions.refreshProjects();
    // Cambiar de proyecto cambia todo el contexto visible (RF-STUDIO-009) e invalida las consultas en curso.
    runsGen++;
    detailGen++;
    contextProjectId = v.activeProjectId;
    set({ projects: v, terminalProjects: v, projectsError: null, ...EMPTY_RUN_CONTEXT });
    await actions.refreshRuns();
  },

  async renameProject(projectId: string, name: string): Promise<boolean> {
    const v = report(await api().projects.rename(projectId, name));
    if (v) await actions.refreshProjects();
    return v !== null;
  },

  async unregisterProject(projectId: string): Promise<void> {
    // El diálogo nativo de main emite un token de un solo uso; sin él, main rechaza la orden (RN-027).
    const token = await api().confirmations.request({ action: 'proyecto.desregistrar', projectId });
    if (!token.ok) {
      if (token.error.code !== 'E-POLICY') set({ notice: fromError(token.error) });
      return;
    }
    projectsEpoch++;
    const v = report(await api().projects.unregister(projectId, token.value.token));
    projectsEpoch++;
    if (!v) return actions.refreshProjects();
    applyProjects(v, { notice: { kind: 'info', text: t('proyectos.aviso.desregistrado') } });
    await actions.refreshRuns();
  },

  async startDemo(mode: ModeId, participants: readonly string[], synthesizer?: string): Promise<void> {
    const projectId = activeProjectId();
    if (!projectId) return;
    const epoch = projectsEpoch;
    set({ busy: true, log: [] });
    const r = await api().simulation.start({
      projectId,
      mode,
      participants,
      ...(synthesizer ? { synthesizer } : {}),
    });
    set({ busy: false });
    if (projectId !== activeProjectId()) return;
    if (epoch !== projectsEpoch) {
      await actions.refreshRuns();
      return;
    }
    const run = report(r);
    if (!run || run.projectId !== projectId) return;
    set((s) => ({ runs: upsertRun(s.runs, run), currentRunId: run.id }));
    await actions.loadRun(run.id);
  },

  async runAction(action: 'cancelar' | 'aceptar' | 'rechazar' | 'cerrar'): Promise<void> {
    const projectId = activeProjectId();
    const runId = state.currentRunId;
    if (!projectId || !runId) return;
    const ref = { projectId, runId };
    const r =
      action === 'cancelar'
        ? await api().runs.cancel(ref)
        : action === 'cerrar'
          ? await api().runs.close(ref)
          : await api().runs.decide(ref, action);
    if (projectId === activeProjectId() && report(r)) await actions.loadRun(runId);
  },
};

/** Solo para pruebas: restablece el estado. */
export function getStoreStateForTests(): AppState {
  return state;
}

export function resetStoreForTests(): void {
  state = initial;
  unsubscribe = null;
  if (prefTimer) clearTimeout(prefTimer);
  prefTimer = null;
  prefFlushing = false;
  prefLastFlush = 0;
  dirtyPrefs.clear();
  touchedPrefs.clear();
  prefsLoaded = false;
  initializing = null;
  syncing = null;
  runsUnread = false;
  lastSeq = 0;
  if (resyncTimer) clearTimeout(resyncTimer);
  resyncTimer = null;
  resyncPending = false;
  resyncInFlight = false;
  resyncLast = Number.NEGATIVE_INFINITY;
  runsGen = 0;
  detailGen = 0;
  projectsEpoch = 0;
  contextProjectId = undefined;
}
