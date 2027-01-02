// Persistencia agrupada de las preferencias de interfaz (defecto: una ráfaga agotaba el límite de preferences.set y
// mostraba un aviso E-RATE al navegar deprisa).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppError, Result } from '../../../shared/kernel/result';
import { DEFAULT_PREFERENCES } from '../../../shared/contracts/ipc/schemas';
import { actions, getStoreStateForTests, resetStoreForTests } from './store';

type SetResult = Result<typeof DEFAULT_PREFERENCES>;
const fail = (code: AppError['code']): SetResult => ({
  ok: false,
  error: { code, message: code, correlationId: 'c' },
});

let calls: { key: string; value: unknown; at: number }[];
let respond: (key: string) => SetResult;

beforeEach(() => {
  vi.useFakeTimers();
  resetStoreForTests();
  calls = [];
  respond = () => ({ ok: true, value: DEFAULT_PREFERENCES });
  vi.stubGlobal('window', {
    nous: {
      preferences: {
        set: (key: string, value: unknown) => {
          calls.push({ key, value, at: Date.now() });
          return Promise.resolve(respond(key));
        },
      },
    },
  });
});
afterEach(() => {
  resetStoreForTests();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const VIEWS = ['control', 'proyectos', 'agentes', 'flujos', 'skills', 'historial', 'configuracion'] as const;

describe('preferencias de interfaz', () => {
  it('[RF-STUDIO-012] [RF-SENTINEL-003] una ráfaga no supera el límite del canal y persiste siempre el último valor', async () => {
    for (let i = 0; i < 40; i++) {
      actions.setView(VIEWS[i % VIEWS.length] ?? 'control');
      if (i % 3 === 0) actions.setPref('tema', i % 2 ? 'oscuro' : 'claro');
      await vi.advanceTimersByTimeAsync(20);
    }
    await vi.advanceTimersByTimeAsync(1000);
    // Ninguna ventana de 1 s supera las 10 escrituras que admite preferences.set.
    for (const c of calls)
      expect(calls.filter((d) => d.at >= c.at && d.at - c.at < 1000).length).toBeLessThanOrEqual(10);
    const lastView = calls.filter((c) => c.key === 'vista').at(-1);
    expect(lastView?.value).toBe(VIEWS[39 % VIEWS.length]);
    expect(getStoreStateForTests().prefs.vista).toBe(VIEWS[39 % VIEWS.length]);
    expect(getStoreStateForTests().notice).toBeNull();
  });

  it('[RF-STUDIO-012] el primer cambio se persiste enseguida', async () => {
    actions.setPref('tema', 'oscuro');
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual([expect.objectContaining({ key: 'tema', value: 'oscuro' })]);
    expect(getStoreStateForTests().prefsPersisted).toBe(true);
  });

  it('[RF-STUDIO-012] un E-RATE se reintenta sin avisar; sin base, se indica que el cambio no se ha guardado', async () => {
    let limited = true;
    respond = () => (limited ? fail('E-RATE') : { ok: true, value: DEFAULT_PREFERENCES });
    actions.setPref('movimiento', 'reducido');
    await vi.advanceTimersByTimeAsync(0);
    limited = false;
    await vi.advanceTimersByTimeAsync(500);
    expect(calls.map((c) => c.value)).toEqual(['reducido', 'reducido']);
    expect(getStoreStateForTests().notice).toBeNull();
    respond = () => fail('E-DB');
    actions.setPref('tema', 'claro');
    await vi.advanceTimersByTimeAsync(200);
    expect(getStoreStateForTests().prefsPersisted).toBe(false);
  });

  it('[RN-016] un rechazo de política se notifica a la usuaria', async () => {
    respond = () => fail('E-POLICY');
    actions.setPref('tema', 'oscuro');
    await vi.advanceTimersByTimeAsync(0);
    expect(getStoreStateForTests().notice).not.toBeNull();
  });

  it('[RF-STUDIO-012] una vista elegida antes de que lleguen las preferencias guardadas no se deshace al cargarlas', async () => {
    let release: (r: SetResult) => void = () => undefined;
    const unavailable = () => Promise.resolve(fail('E-DB'));
    const nous = (window as unknown as { nous: Record<string, Record<string, unknown>> }).nous;
    Object.assign(nous, {
      events: { subscribe: () => () => undefined },
      system: { getInfo: unavailable, getStatus: unavailable },
      projects: { list: unavailable },
      agents: { list: unavailable },
    });
    nous['preferences'] = {
      ...nous['preferences'],
      // La lectura espera al arranque de la base, como en main.
      get: () => new Promise<SetResult>((r) => (release = r)),
    };
    const booting = actions.init();
    await vi.advanceTimersByTimeAsync(0);
    actions.setView('agentes');
    release({ ok: true, value: { ...DEFAULT_PREFERENCES, vista: 'control', tema: 'oscuro' } });
    await booting;
    // Prevalece lo que eligió la usuaria; lo demás llega de la base.
    expect(getStoreStateForTests().prefs.vista).toBe('agentes');
    expect(getStoreStateForTests().prefs.tema).toBe('oscuro');
    // Tras la carga, los cambios siguen la vía normal.
    actions.setView('skills');
    expect(getStoreStateForTests().prefs.vista).toBe('skills');
  });
});

// Revisión independiente (GIT-07): carreras del Centro de control y del arranque.
describe('consistencia del estado frente a respuestas tardías', () => {
  type Deferred<T> = { promise: Promise<T>; resolve: (v: T) => void };
  const deferred = <T>(): Deferred<T> => {
    let resolve: (v: T) => void = () => undefined;
    const promise = new Promise<T>((r) => (resolve = r));
    return { promise, resolve };
  };
  const okv = <T>(value: T) => Promise.resolve({ ok: true as const, value });
  const list = (active: string) => ({ projects: [], activeProjectId: active });
  const nous = () => (window as unknown as { nous: Record<string, Record<string, unknown>> }).nous;

  it('[RF-STUDIO-009] una lectura fallida conserva el último proyecto y la sesión personal', async () => {
    let available = true;
    Object.assign(nous(), {
      projects: { list: () => (available ? okv(list('A')) : Promise.resolve(fail('E-DB'))) },
    });
    await actions.refreshProjects();
    available = false;
    await actions.refreshProjects();
    expect(getStoreStateForTests().terminalProjects?.activeProjectId).toBe('A');
    expect(getStoreStateForTests().projectsError?.code).toBe('E-DB');
  });

  it('[RF-STUDIO-009] el inicio tardío de A no se incorpora al proyecto B', async () => {
    const late = deferred<unknown>();
    const get = vi.fn(() => okv({}));
    Object.assign(nous(), {
      projects: { list: () => okv(list('A')), select: () => okv(list('B')) },
      simulation: { start: () => late.promise },
      runs: { list: () => okv([]), get },
    });
    await actions.refreshProjects();
    const pending = actions.startDemo('fusion', ['codex']);
    await actions.selectProject('B');
    late.resolve({ ok: true, value: { id: 'run-A', projectId: 'A', state: 'borrador' } });
    await pending;
    expect(getStoreStateForTests().runs).toEqual([]);
    expect(getStoreStateForTests().currentRunId).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('[RF-STUDIO-009] una lista de ejecuciones del proyecto anterior que llega tarde no se muestra en el nuevo', async () => {
    const lateA = deferred<unknown>();
    const runsGet = vi.fn(() => okv({}));
    Object.assign(nous(), {
      projects: { list: () => okv(list('A')), select: () => okv(list('B')) },
      runs: {
        list: (id: string) => (id === 'A' ? lateA.promise : okv([])),
        get: runsGet,
      },
    });
    await actions.refreshProjects();
    const pending = actions.refreshRuns();
    await actions.selectProject('B');
    lateA.resolve({ ok: true, value: [{ id: 'run-A', projectId: 'A', state: 'en_ejecucion' }] });
    await pending;
    expect(getStoreStateForTests().runs).toEqual([]);
    expect(getStoreStateForTests().currentRunId).toBeNull();
    expect(runsGet).not.toHaveBeenCalled();
  });

  it('[RF-STUDIO-009] tras A → B → A, la lista antigua de A no sustituye a la nueva', async () => {
    const lateA = deferred<unknown>();
    let calls = 0;
    let active = 'A';
    Object.assign(nous(), {
      projects: {
        list: () => okv(list(active)),
        select: (id: string) => {
          active = id;
          return okv(list(id));
        },
      },
      runs: {
        list: (id: string) => {
          if (id !== 'A') return okv([]);
          calls++;
          return calls === 1 ? lateA.promise : okv([]);
        },
        get: () => okv({}),
      },
    });
    await actions.refreshProjects();
    const stale = actions.refreshRuns();
    await actions.selectProject('B');
    await actions.selectProject('A');
    lateA.resolve({ ok: true, value: [{ id: 'run-viejo', projectId: 'A', state: 'en_ejecucion' }] });
    await stale;
    expect(getStoreStateForTests().runs).toEqual([]);
    expect(getStoreStateForTests().currentRunId).toBeNull();
  });

  it('[RF-STUDIO-009] una lista de proyectos pedida antes de seleccionar B no devuelve el proyecto activo a A', async () => {
    const lateList = deferred<unknown>();
    let first = true;
    Object.assign(nous(), {
      projects: {
        list: () => {
          if (!first) return okv(list('B'));
          first = false;
          return lateList.promise;
        },
        select: (id: string) => okv(list(id)),
      },
      runs: { list: () => okv([]), get: () => okv({}) },
    });
    // Por ejemplo, la lista que sigue a un renombrado, todavía en curso al cambiar de proyecto.
    const pending = actions.refreshProjects();
    await actions.selectProject('B');
    lateList.resolve({ ok: true, value: list('A') });
    await pending;
    expect(getStoreStateForTests().projects?.activeProjectId).toBe('B');
    // Las listas posteriores a la selección sí se aplican.
    await actions.refreshProjects();
    expect(getStoreStateForTests().projects?.activeProjectId).toBe('B');
  });

  it('[RF-STUDIO-009] si la selección falla, la lista válida descartada mientras tanto se vuelve a pedir', async () => {
    const lateList = deferred<unknown>();
    const renamed = { projects: [{ id: 'A', name: 'Nombre nuevo' }], activeProjectId: 'A' };
    let calls = 0;
    Object.assign(nous(), {
      projects: {
        list: () => (++calls === 1 ? lateList.promise : okv(renamed)),
        select: () =>
          Promise.resolve({ ok: false, error: { code: 'E-CONFLICT', message: 'x', correlationId: 'c' } }),
      },
      runs: { list: () => okv([]), get: () => okv({}) },
    });
    // La lista posterior a un renombrado guardado coincide con una selección que falla.
    const pending = actions.refreshProjects();
    await actions.selectProject('B');
    lateList.resolve({ ok: true, value: renamed });
    await pending;
    expect(getStoreStateForTests().projects).toEqual(renamed);
  });

  it('[RF-STUDIO-009] si la lista recuperada trae otro proyecto activo, no queda el contexto del anterior', async () => {
    let active = 'A';
    const runsListed: string[] = [];
    Object.assign(nous(), {
      projects: {
        list: () => okv(list(active)),
        // main guardó la selección, pero su respuesta falló (por ejemplo, al leer la lista).
        select: (id: string) => {
          active = id;
          return Promise.resolve({ ok: false, error: { code: 'E-DB', message: 'x', correlationId: 'c' } });
        },
      },
      runs: {
        list: (id: string) => {
          runsListed.push(id);
          return okv(id === 'A' ? [{ id: 'run-A', projectId: 'A', state: 'en_ejecucion' }] : []);
        },
        get: (q: { runId: string }) => okv({ run: { id: q.runId, projectId: 'A', state: 'en_ejecucion' } }),
      },
    });
    await actions.refreshProjects();
    await actions.refreshRuns();
    expect(getStoreStateForTests().currentRunId).toBe('run-A');
    await actions.selectProject('B');
    const st = getStoreStateForTests();
    expect(st.projects?.activeProjectId).toBe('B');
    expect(st.runs).toEqual([]);
    expect(st.currentRunId).toBeNull();
    expect(st.runDetail).toBeNull();
    expect(runsListed.at(-1)).toBe('B');
  });

  it('[RF-STUDIO-009] si la lista falla antes de recuperar otro proyecto activo, tampoco queda el contexto del anterior', async () => {
    let active = 'A';
    let listFails = false;
    const runsListed: string[] = [];
    Object.assign(nous(), {
      projects: {
        list: () =>
          listFails
            ? Promise.resolve({ ok: false, error: { code: 'E-DB', message: 'x', correlationId: 'c' } })
            : okv(list(active)),
        select: (id: string) => {
          active = id;
          listFails = true;
          return Promise.resolve({ ok: false, error: { code: 'E-DB', message: 'x', correlationId: 'c' } });
        },
      },
      runs: {
        list: (id: string) => {
          runsListed.push(id);
          return okv(id === 'A' ? [{ id: 'run-A', projectId: 'A', state: 'en_ejecucion' }] : []);
        },
        get: (q: { runId: string }) => okv({ run: { id: q.runId, projectId: 'A', state: 'en_ejecucion' } }),
      },
    });
    await actions.refreshProjects();
    await actions.refreshRuns();
    expect(getStoreStateForTests().runDetail).not.toBeNull();
    // La selección falla y la lista de recuperación también; más tarde, la lista ya trae B.
    await actions.selectProject('B');
    expect(getStoreStateForTests().projects).toBeNull();
    listFails = false;
    await actions.refreshProjects();
    const st = getStoreStateForTests();
    expect(st.projects?.activeProjectId).toBe('B');
    expect(st.runs).toEqual([]);
    expect(st.currentRunId).toBeNull();
    expect(st.runDetail).toBeNull();
    expect(runsListed.at(-1)).toBe('B');
  });

  it('[RF-STUDIO-009] durante el arranque, los eventos de A ya incorporados no quedan al recuperar B', async () => {
    let listener: (b: { seq: number; events: unknown[] }) => void = () => undefined;
    const agentsPending = deferred<unknown>();
    const unavailable = () => Promise.resolve(fail('E-DB'));
    let active = 'A';
    const runsListed: string[] = [];
    Object.assign(nous(), {
      events: {
        subscribe: (l: typeof listener) => {
          listener = l;
          return () => undefined;
        },
      },
      system: { getInfo: unavailable, getStatus: unavailable },
      // La lista inicial ya activa A mientras la consulta de agentes sigue pendiente.
      agents: { list: () => agentsPending.promise },
      projects: {
        list: () => okv(list(active)),
        select: (id: string) => {
          active = id;
          return Promise.resolve({ ok: false, error: { code: 'E-DB', message: 'x', correlationId: 'c' } });
        },
      },
      runs: {
        list: (id: string) => {
          runsListed.push(id);
          return okv([]);
        },
        get: () => okv({}),
      },
    });
    nous()['preferences'] = { ...nous()['preferences'], get: () => okv(DEFAULT_PREFERENCES) };
    const booting = actions.init();
    await vi.advanceTimersByTimeAsync(0);
    expect(getStoreStateForTests().projects?.activeProjectId).toBe('A');
    // Studio ya incorpora eventos de A…
    listener({
      seq: 1,
      events: [
        {
          type: 'agent.activity',
          projectId: 'A',
          runId: 'run-A',
          agent: 'codex',
          phase: 'intercambio',
          kind: 'actividad',
          intensity: 0.5,
          text: 'trabajando en A',
          simulated: true,
        },
      ],
    });
    expect(getStoreStateForTests().agentLive['codex']).toBeDefined();
    // …y main guarda la selección de B, pero su respuesta falla; la lista recuperada trae B.
    await actions.selectProject('B');
    const st = getStoreStateForTests();
    expect(st.projects?.activeProjectId).toBe('B');
    expect(st.agentLive).toEqual({});
    expect(st.live).toEqual({});
    expect(runsListed).toContain('B');
    agentsPending.resolve(fail('E-DB'));
    await booting;
  });

  it('[RF-STUDIO-009] el detalle de una ejecución del proyecto anterior que llega tarde se descarta', async () => {
    const lateDetail = deferred<unknown>();
    Object.assign(nous(), {
      projects: { list: () => okv(list('A')), select: () => okv(list('B')) },
      runs: { list: () => okv([]), get: () => lateDetail.promise },
    });
    await actions.refreshProjects();
    const pending = actions.loadRun('run-A');
    await actions.selectProject('B');
    lateDetail.resolve({ ok: true, value: { run: { id: 'run-A' } } });
    await pending;
    expect(getStoreStateForTests().runDetail).toBeNull();
    expect(getStoreStateForTests().currentRunId).toBeNull();
  });

  it('[RF-STUDIO-012] dos inicializaciones simultáneas leen las preferencias una sola vez', async () => {
    const get = vi.fn(() => okv(DEFAULT_PREFERENCES));
    const unavailable = () => Promise.resolve(fail('E-DB'));
    Object.assign(nous(), {
      events: { subscribe: () => () => undefined },
      system: { getInfo: unavailable, getStatus: unavailable },
      projects: { list: unavailable },
      agents: { list: unavailable },
    });
    nous()['preferences'] = { ...nous()['preferences'], get };
    await Promise.all([actions.init(), actions.init()]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  // PostgreSQL simulado: todo lo que depende de él falla mientras está caído.
  async function withDatabase(initially: 'disponible' | 'no_disponible') {
    let database = initially;
    let seq = 0;
    let listener: (b: { seq: number; events: unknown[] }) => void = () => undefined;
    const saved: Record<string, unknown> = { tema: 'oscuro' };
    const read = <T>(value: () => T) =>
      vi.fn(() => (database === 'disponible' ? okv(value()) : Promise.resolve(fail('E-DB'))));
    const projects = read(() => list('A'));
    const run = { id: 'r1', projectId: 'A', state: 'completada' };
    const runs = { list: read(() => [run]), get: read(() => ({ run })) };
    Object.assign(nous(), {
      events: {
        subscribe: (l: typeof listener) => {
          listener = l;
          return () => undefined;
        },
      },
      system: {
        getInfo: () => okv({}),
        getStatus: () => okv({ database: { state: database } }),
      },
      projects: { list: projects },
      agents: { list: read(() => [{ slug: 'codex' }]) },
      runs,
      preferences: {
        get: read(() => ({ ...DEFAULT_PREFERENCES, ...saved })),
        set: (key: string, value: unknown) => read(() => (saved[key] = value))(),
      },
    });
    const status = async (state: typeof database) => {
      database = state;
      listener({ seq: ++seq, events: [{ type: 'system.status', status: { database: { state } } }] });
      await vi.advanceTimersByTimeAsync(1000);
    };
    await actions.init();
    return { status, saved, projects, runs, fall: () => (database = 'no_disponible') };
  }

  it('[RF-SENTINEL-016] [RNF-AVAIL-003] si PostgreSQL arranca después que NOUS, se carga todo sin reiniciar', async () => {
    const { status, saved, projects } = await withDatabase('no_disponible');
    expect(getStoreStateForTests().projectsError?.code).toBe('E-DB');
    actions.setView('agentes');
    await status('no_disponible');
    expect(getStoreStateForTests().prefsPersisted).toBe(false);
    await status('disponible');
    const s = getStoreStateForTests();
    expect(s.projectsError).toBeNull();
    expect(s.projects?.activeProjectId).toBe('A');
    expect(s.agents).toHaveLength(1);
    // Llega lo que estaba guardado y se guarda lo que se cambió mientras tanto.
    expect(s.prefs).toMatchObject({ tema: 'oscuro', vista: 'agentes' });
    expect(saved).toEqual({ tema: 'oscuro', vista: 'agentes' });
    expect(s.prefsPersisted).toBe(true);
    const reads = projects.mock.calls.length;
    await status('disponible');
    expect(projects.mock.calls.length).toBe(reads);
  });

  it('[RF-SENTINEL-016] [RNF-AVAIL-003] tras una caída se recupera, también si fue tan breve que ningún sondeo la vio', async () => {
    const { status, saved, projects, fall } = await withDatabase('disponible');
    await status('disponible');
    await status('no_disponible');
    const reads = projects.mock.calls.length;
    await status('disponible');
    expect(projects.mock.calls.length).toBe(reads + 1);
    fall();
    actions.setPref('tema', 'claro');
    await actions.refreshProjects();
    expect(getStoreStateForTests().projectsError?.code).toBe('E-DB');
    await status('disponible');
    expect(getStoreStateForTests().projectsError).toBeNull();
    expect(getStoreStateForTests().prefs.tema).toBe('claro');
    expect(saved['tema']).toBe('claro');
  });

  it.each([
    ['la lista de ejecuciones', () => actions.refreshRuns()],
    ['el detalle de una ejecución', () => actions.loadRun('r1')],
  ])(
    '[RF-SENTINEL-016] [RNF-AVAIL-003] si la caída solo impidió leer %s, se lee después',
    async (_, read) => {
      const { status, runs, fall } = await withDatabase('disponible');
      await status('disponible');
      fall();
      expect(await read()).toBe('E-DB');
      const before = [runs.list.mock.calls.length, runs.get.mock.calls.length] as const;
      await status('disponible');
      const after = [runs.list.mock.calls.length, runs.get.mock.calls.length];
      expect(after).toEqual([before[0] + 1, before[1] + 1]);
      await status('disponible');
      expect([runs.list.mock.calls.length, runs.get.mock.calls.length]).toEqual(after);
    },
  );

  it('[RF-STUDIO-002] un salto en la secuencia de eventos vuelve a consultar el estado por IPC', async () => {
    let listener: (b: { seq: number; events: unknown[] }) => void = () => undefined;
    const runsList = vi.fn(() => okv([]));
    const unavailable = () => Promise.resolve(fail('E-DB'));
    Object.assign(nous(), {
      events: {
        subscribe: (l: typeof listener) => {
          listener = l;
          return () => undefined;
        },
      },
      system: { getInfo: unavailable, getStatus: unavailable },
      projects: { list: () => okv(list('A')) },
      agents: { list: unavailable },
      runs: { list: runsList, get: () => okv({}) },
    });
    nous()['preferences'] = { ...nous()['preferences'], get: () => okv(DEFAULT_PREFERENCES) };
    await actions.init();
    const before = runsList.mock.calls.length;
    listener({ seq: 1, events: [] });
    listener({ seq: 2, events: [] });
    await vi.advanceTimersByTimeAsync(0);
    expect(runsList.mock.calls.length).toBe(before);
    listener({ seq: 4, events: [] }); // falta el lote 3
    await vi.advanceTimersByTimeAsync(0);
    expect(runsList.mock.calls.length).toBe(before + 1);
  });

  // Entorno común de las pruebas de resincronización: suscripción a eventos y runs.list configurable.
  async function subscribed(runsList: () => Promise<unknown>) {
    let listener: (b: { seq: number; events: unknown[] }) => void = () => undefined;
    const unavailable = () => Promise.resolve(fail('E-DB'));
    const spy = vi.fn(runsList);
    Object.assign(nous(), {
      events: {
        subscribe: (l: typeof listener) => {
          listener = l;
          return () => undefined;
        },
      },
      system: { getInfo: unavailable, getStatus: unavailable },
      projects: { list: () => okv(list('A')) },
      agents: { list: unavailable },
      runs: { list: spy, get: () => okv({}) },
    });
    nous()['preferences'] = { ...nous()['preferences'], get: () => okv(DEFAULT_PREFERENCES) };
    await actions.init();
    return { send: (seq: number) => listener({ seq, events: [] }), spy, before: spy.mock.calls.length };
  }

  it('[RF-STUDIO-002] los huecos que llegan con una consulta en curso producen como mucho una más', async () => {
    const slow = deferred<unknown>();
    let calls = 0;
    const { send, spy, before } = await subscribed(() => (++calls === 2 ? slow.promise : okv([])));
    send(2);
    await vi.advanceTimersByTimeAsync(0);
    expect(spy.mock.calls.length).toBe(before + 1);
    // Bajo saturación siguen llegando lotes con hueco mientras la consulta está en curso.
    for (const seq of [4, 6, 8, 10]) send(seq);
    await vi.advanceTimersByTimeAsync(0);
    expect(spy.mock.calls.length).toBe(before + 1);
    slow.resolve({ ok: true, value: [] });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(spy.mock.calls.length).toBe(before + 2);
  });

  it('[RF-STUDIO-002] [RF-SENTINEL-003] con respuestas rápidas, la resincronización no supera el límite de runs.list', async () => {
    const { send, spy } = await subscribed(() => okv([]));
    const at: number[] = [];
    spy.mockImplementation(() => {
      at.push(Date.now());
      return okv([]);
    });
    // Un lote con hueco cada 50 ms durante 3 s.
    for (let seq = 2; seq <= 120; seq += 2) {
      send(seq);
      await vi.advanceTimersByTimeAsync(50);
    }
    await vi.advanceTimersByTimeAsync(1_000);
    expect(at.length).toBeGreaterThan(0);
    // Como mucho 4 por segundo: deja margen a las demás consultas dentro de las 10 que admite el canal.
    for (const t0 of at) expect(at.filter((t) => t >= t0 && t - t0 < 1_000).length).toBeLessThanOrEqual(4);
  });

  it('[RF-STUDIO-002] un rechazo de la promesa de IPC no bloquea las resincronizaciones siguientes', async () => {
    let calls = 0;
    const { send, spy, before } = await subscribed(() =>
      ++calls === 2 ? Promise.reject(new Error('IPC no disponible')) : okv([]),
    );
    send(2);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(spy.mock.calls.length).toBe(before + 1);
    send(4);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(spy.mock.calls.length).toBe(before + 2);
  });

  it('[RF-STUDIO-002] un E-RATE del detalle durante la resincronización también se reintenta', async () => {
    const run = { id: 'run-A', projectId: 'A', state: 'en_ejecucion' };
    const { send, spy, before } = await subscribed(() => okv([run]));
    let gets = 0;
    const rate = { ok: false, error: { code: 'E-RATE', message: 'x', correlationId: 'c' } };
    nous()['runs'] = {
      list: spy,
      get: () => (++gets === 1 ? Promise.resolve(rate) : okv({ run })),
    };
    send(2);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(spy.mock.calls.length).toBe(before + 2);
    expect(gets).toBe(2);
    expect(getStoreStateForTests().runDetail).toEqual({ run });
  });

  it('[RF-STUDIO-002] una resincronización rechazada por frecuencia se reintenta; otro error no', async () => {
    let calls = 0;
    const rate = { ok: false, error: { code: 'E-RATE', message: 'x', correlationId: 'c' } };
    const { send, spy, before } = await subscribed(() => (++calls === 2 ? Promise.resolve(rate) : okv([])));
    send(2);
    await vi.advanceTimersByTimeAsync(0);
    expect(spy.mock.calls.length).toBe(before + 1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(spy.mock.calls.length).toBe(before + 2);
    // Sin base de datos no se insiste: la siguiente pérdida volverá a intentarlo.
    spy.mockImplementation(() => Promise.resolve(fail('E-DB')));
    send(4);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(spy.mock.calls.length).toBe(before + 3);
  });
});
