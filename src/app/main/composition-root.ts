// Raíz de composición de main (ARCHITECTURE §8 y §10.2). Registra los canales IPC v1 de forma síncrona y arranca
// los servicios en segundo plano: la ventana aparece enseguida y cada canal espera al arranque. Sin PostgreSQL,
// NOUS queda en modo degradado: los indicadores lo muestran y los casos de uso que necesitan datos responden E-DB.
import { supportsProjectServices } from './adapters/platform';
import { recoverAtStartup } from './services/consultation-recovery';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { app, ipcMain, type IpcMainInvokeEvent } from 'electron';
import {
  createGitRunner,
  readGitSnapshot,
  GitService,
  ModeTemplateRegistry,
  ProjectRegistry,
  RunService,
  SimulationOrchestrator,
  type RunActivity,
} from '../../modules/core/public';
import { connectionFailure, openMemory, type MemoryHandle } from '../../modules/memory/public';
import { AgentHostClient, AgentRegistry, DEMO_PHASE_MS } from '../../modules/nexus/public';
import {
  AuditService,
  buildChildEnv,
  ConfirmationService,
  createFileLogger,
  createFileSecretStore,
  createNodeConfirmationCrypto,
  CredentialVault,
  defaultProtectedLocations,
  PathGuard,
  SecretDetector,
  type AuditRecordInput,
} from '../../modules/sentinel/public';
import type { AuditState, DatabaseState, NousEvent, SystemStatus } from '../../shared/contracts/ipc/channels';
import { electronSafeStorage } from './adapters/safe-storage';
import { createNativeConfirmationPrompt } from './confirmation/native-prompt';
import type { EnvironmentSelection } from './environment';
import { agentStoreOn, auditStoreOn } from './bridges/memory-bridges';
import { spawnAgentHost } from './hosts/agent-host-channel';
import { createIpcGateway, type GatewayAuditEntry } from './ipc/gateway';
import { registerBackup } from './ipc/backup';
import { ManualBackupService } from './services/manual-backup';
import { registerChannels } from './ipc/channels-v1';
import { toRunView, type CoreServices, type Runtime } from './runtime';
import type { OngoingWork } from './window';
import { isTrustedSender, type TrustedSenders } from './ipc/sender';
import { EventHub } from './services/event-hub';
import { PreferencesService } from './services/preferences';
import { probeStorage } from './services/storage-probe';
import { TempManager } from './services/temp-manager';

/** Intervalo de sondeo de los indicadores (RF-STUDIO-011, criterio 4). */
export const STATUS_POLL_MS = 10_000;
/** Semilla fija del entorno de pruebas para que las demostraciones sean reproducibles (RF-NEXUS-018). */
export const TEST_SIMULATION_SEED = 73189;
const DATABASE_LOST =
  'PostgreSQL ha dejado de responder. NOUS volverá a conectarse en cuanto esté disponible. Si estabas guardando algo, comprueba entonces si se guardó.';

export interface Composition {
  readonly trusted: { windowIds: Set<number>; origins: string[] };
  readonly runtime: Runtime;
  ongoing(): OngoingWork;
  shutdown(): Promise<void>;
}

const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

const ACTIVITY_KIND: Record<string, Extract<NousEvent, { type: 'agent.activity' }>['kind'] | undefined> = {
  'turn.started': 'inicio',
  activity: 'actividad',
  'message.delta': 'mensaje',
  'message.completed': 'mensaje',
  'artifact.produced': 'artefacto',
  'turn.completed': 'fin',
  'turn.cancelled': 'cancelado',
  'turn.failed': 'error',
};

function activityToEvent(a: RunActivity): NousEvent | null {
  if (a.kind === 'run.phase') {
    return {
      type: 'run.phase',
      projectId: a.projectId,
      runId: a.runId,
      phase: a.phase,
      participants: [...a.participants],
      synthesizer: a.synthesizer,
      at: a.at,
      expectedMs: a.expectedMs,
    };
  }
  const kind = ACTIVITY_KIND[a.event.type];
  if (!kind) return null;
  const e = a.event;
  const text =
    e.type === 'message.completed' || e.type === 'message.delta'
      ? e.text
      : e.type === 'activity'
        ? e.label
        : null;
  return {
    type: 'agent.activity',
    projectId: a.projectId,
    runId: a.runId,
    agent: a.agent,
    phase: a.phase,
    kind,
    intensity: e.type === 'activity' ? e.intensity : kind === 'inicio' || kind === 'fin' ? 0.6 : 0.3,
    text: text === null ? null : text.slice(0, 500),
    simulated: true,
  };
}

export function compose(environment: EnvironmentSelection, origins: string[]): Composition {
  const bootCorrelation = randomUUID();
  const trusted: TrustedSenders & { windowIds: Set<number>; origins: string[] } = {
    windowIds: new Set<number>(),
    origins,
  };
  const detector = new SecretDetector();
  const nativeServices = supportsProjectServices(process.platform);
  const logger = createFileLogger({ dir: join(environment.runRoot, 'logs'), detector });
  const log: Runtime['log'] = (level, event, data) =>
    logger.log({ level, module: 'main', event, ...(data ? { data } : {}) });
  const temps = new TempManager(join(environment.runRoot, 'tmp'));
  const vault = new CredentialVault({
    storage: electronSafeStorage,
    files: createFileSecretStore(environment.environmentRoot),
    registerKnownSecret: (v) => detector.registerKnownSecret(v),
    audit: (e) =>
      log(e.event === 'corrupto' ? 'error' : 'info', `boveda.${e.event}`, { secretId: e.secretId }),
  });
  const events = new EventHub({
    containsSecret: (s) => detector.containsKnownSecret(s),
    onDropped: (reason) => log('warn', 'eventos.descartados', { reason }),
  });

  let core: CoreServices | null = null;
  let db: { state: DatabaseState; detail: string | null; retry: boolean } = {
    state: 'no_disponible',
    detail: 'Iniciando…',
    retry: false,
  };
  let auditState: { state: AuditState; rows: number; verifiedAt: string | null } = {
    state: 'no_disponible',
    rows: 0,
    verifiedAt: null,
  };

  const audit = async (entry: AuditRecordInput): Promise<void> => {
    // Sin base, la auditoría no se pierde del todo: queda en el registro (redactado) con su objeto y sus detalles.
    if (!core)
      return log('warn', 'auditoria.sin_base', {
        action: entry.action,
        objeto: entry.objectRef ?? null,
        detalles: entry.details ?? {},
      });
    try {
      await core.auditService.record(entry);
    } catch {
      log('error', 'auditoria.fallo', { action: entry.action });
    }
  };

  const reveal = async (id: string): Promise<string> => {
    const r = await vault.reveal(id, 'main');
    if (!r.ok) throw Object.assign(new Error(r.error.message), { code: r.error.code });
    return r.value;
  };

  // --- agent-host ---------------------------------------------------------------------------------------------
  const hostTempKey = `agent-host-${randomUUID()}`;
  const host = new AgentHostClient({
    spawn: () => spawnAgentHost(join(__dirname, 'agent-host.js'), join(temps.root, hostTempKey)),
    onStateChange: (state) =>
      log(state === 'listo' || state === 'detenido' ? 'info' : 'warn', 'agent_host.estado', { state }),
    onInstanceLost: () => void core?.orchestrator.hostLost(randomUUID()),
  });
  // Una sola promesa de arranque: dos órdenes simultáneas no lanzan dos hosts ni sustituyen el canal del primero.
  let hostStarting: Promise<boolean> | null = null;
  const ensureHost = (): Promise<boolean> => {
    if (!nativeServices) return Promise.resolve(false);
    if (host.state === 'listo') return Promise.resolve(true);
    hostStarting ??= (async () => {
      await temps.acquire(hostTempKey);
      return host.start();
    })().finally(() => {
      hostStarting = null;
    });
    return hostStarting;
  };

  // --- servicios con base de datos ------------------------------------------------------------------------------
  async function buildCore(memory: MemoryHandle): Promise<CoreServices> {
    const auditService = new AuditService({
      store: auditStoreOn(memory.audit),
      hash: sha256,
      detector,
      now: Date.now,
    });
    const auditFn = (e: AuditRecordInput) =>
      auditService.record(e).catch(() => log('error', 'auditoria.fallo', { action: e.action }));
    const ids = { newId: () => randomUUID() };
    const clock = { now: () => Date.now() };
    const guard = new PathGuard(defaultProtectedLocations(process.env));
    const runner = createGitRunner(buildChildEnv({ base: process.env, tempDir: temps.root }));
    const git = new GitService(runner, detector);
    const templates = new ModeTemplateRegistry();
    const agents = new AgentRegistry(agentStoreOn(memory.agents), () => randomUUID(), Date.now);
    const runs = new RunService({
      runs: memory.runs,
      templates,
      agents: async () =>
        (await agents.list()).map((a) => ({ id: a.id, enabled: a.enabled, simulated: a.simulated })),
      audit: auditFn,
      publish: (change) => {
        void memory.runs
          .get(change.projectId, change.runId)
          .then((r) => r && events.publish({ type: 'run.state', run: toRunView(r) }));
      },
      ids,
      clock,
    });
    const orchestrator = new SimulationOrchestrator({
      runs,
      templates,
      adapterFor: (p) => host.adapter(p.slug, p.kind),
      publish: (a) => {
        const e = activityToEvent(a);
        if (e) events.publish(e);
      },
      newTurnId: () => randomUUID(),
      now: Date.now,
      phaseMs: DEMO_PHASE_MS,
      separationMs: 12_000,
      onError: (event, detail) => log('error', event, { error: detail }),
    });
    const projects = new ProjectRegistry({
      repo: memory.projects,
      canonicalDirectory: (p) => guard.canonicalDirectory(p),
      detectGit: (dir) => git.detect(dir),
      audit: auditFn,
      ids,
      clock,
    });
    const preferences = new PreferencesService({ settings: memory.settings, audit: auditFn, now: Date.now });
    return {
      memory,
      auditService,
      projects,
      runs,
      orchestrator,
      agents,
      preferences,
      patchBase: {
        guard,
        snapshot: (root, paths, verifyWorktree) => readGitSnapshot(runner, root, paths, verifyWorktree),
      },
    };
  }

  async function openDatabase(): Promise<void> {
    if (!nativeServices) return;
    const r = await openMemory({
      environment: environment.name,
      environmentRoot: environment.environmentRoot,
      schema: environment.schema,
      migrationsDir: join(app.getAppPath(), 'db', 'migrations'),
      appVersion: app.getVersion(),
      runtimePassword: () => reveal('postgres.runtime'),
      migratorPassword: () => reveal('postgres.migrator'),
      correlationId: bootCorrelation,
    });
    if (!r.ok) {
      const blocked = ['E-INTEGRITY', 'E-CONFIG', 'E-POLICY'].includes(r.error.code);
      db = {
        state: blocked ? 'bloqueada' : 'no_disponible',
        detail: r.error.message,
        retry: r.error.code === 'E-DB',
      };
      log('error', 'memoria.no_disponible', { code: r.error.code, details: r.error.details ?? [] });
      return;
    }
    const built = await buildCore(r.value);
    // También al reconectar. Ningún canal debe poder abrir un diario mientras se reconcilia.
    const consultations = await recoverAtStartup(built.memory.settings, await built.projects.list());
    core = built;
    db = { state: 'disponible', detail: null, retry: false };
    log('info', 'memoria.abierta', {
      schema: r.value.schemaInfo.current,
      aplicadas: r.value.schemaInfo.appliedNow.length,
    });

    const chain = await built.auditService.verify();
    auditState = {
      state: chain.ok ? 'verificada' : 'alterada',
      rows: chain.rows,
      verifiedAt: new Date().toISOString(),
    };
    if (!chain.ok)
      log('error', 'auditoria.cadena_alterada', { brokenAt: chain.brokenAt, reason: chain.reason });
    await built.agents.seedSimulated();
    const recovered = await built.runs.recover(bootCorrelation);
    await audit({
      actor: 'sistema',
      action: 'sistema.arranque',
      details: {
        entorno: environment.name,
        interrumpidas: recovered.length,
        consultasInterrumpidas: consultations.recovered,
        consultasSinReconciliar: consultations.failed,
      },
    });
  }

  let opening: Promise<void> | null = null;
  const tryOpen = (): Promise<void> => (opening ??= openDatabase().finally(() => (opening = null)));

  async function boot(): Promise<void> {
    if (!nativeServices) {
      db = {
        state: 'sin_aprovisionar',
        detail:
          'Vista de evaluación. Los proyectos, la terminal y los proveedores requieren adaptadores validados para este sistema.',
        retry: false,
      };
      return;
    }
    // Cada prueba ya utiliza una raíz desechable. No se exploran sus subcarpetas al arrancar.
    const swept = environment.name === 'test' ? null : await temps.sweep().catch(() => null);
    log('info', 'arranque', { entorno: environment.name, temporales: swept });
    if (environment.name === 'app') {
      db = {
        state: 'sin_aprovisionar',
        detail: 'La base de la aplicación (nous_app) se aprovisiona en M1. Usa el entorno de desarrollo.',
        retry: false,
      };
      return;
    }
    const provisioned = (await vault.has('postgres.runtime')) && (await vault.has('postgres.migrator'));
    if (!provisioned) {
      db = {
        state: 'sin_aprovisionar',
        detail: `El entorno ${environment.name} no tiene credenciales. Ejecuta tools/db/provision/provision.mjs.`,
        retry: false,
      };
      return;
    }
    await tryOpen();
  }

  const booted = boot().catch(() => {
    db = { state: 'no_disponible', detail: 'Fallo inesperado al iniciar la base de datos.', retry: true };
    log('error', 'arranque.fallo');
  });

  async function status(): Promise<SystemStatus> {
    const checkedAt = new Date().toISOString();
    if (core && !(await core.memory.ping()))
      db = { state: 'no_disponible', detail: 'PostgreSQL no responde.', retry: false };
    else if (core) db = { state: 'disponible', detail: null, retry: false };
    const storage = await probeStorage(environment.environmentRoot);
    return {
      database: {
        state: db.state,
        detail: db.detail,
        schemaVersion: core?.memory.schemaInfo.current ?? null,
        checkedAt,
      },
      storage: { ...storage, checkedAt },
      audit: auditState,
      agentHost: { state: host.state },
      pollMs: STATUS_POLL_MS,
    };
  }

  let publishing: Promise<void> | null = null;
  const publishStatus = () =>
    (publishing ??= status()
      .then((current) => events.publish({ type: 'system.status', status: current }))
      .finally(() => (publishing = null)));
  const poll = setInterval(() => {
    void (async () => {
      if (!core && db.retry) await tryOpen();
      await publishStatus();
    })();
  }, STATUS_POLL_MS);
  poll.unref();

  // --- IPC -------------------------------------------------------------------------------------------------------
  const gatewayAudit = (entry: GatewayAuditEntry) =>
    void audit({
      actor: 'sistema',
      action: `ipc.${entry.event}`,
      objectKind: 'canal_ipc',
      objectRef: entry.channel,
      details: { correlacion: entry.correlationId },
    });
  const confirmations = new ConfirmationService({
    prompt: createNativeConfirmationPrompt(),
    crypto: createNodeConfirmationCrypto(),
    clock: { now: () => Date.now() },
    audit: (e) =>
      void audit({
        actor: 'usuaria',
        action: `confirmacion.${e.event}`,
        objectKind: 'accion',
        objectRef: e.action,
        details: e.reason ? { motivo: e.reason } : {},
      }),
    ttlMs: 60_000,
  });
  const gateway = createIpcGateway<IpcMainInvokeEvent>({
    registrar: ipcMain,
    senderFacts: (event) => ({
      webContentsId: event.sender.id,
      frameUrl: event.senderFrame?.url ?? null,
      isMainFrame: event.senderFrame !== null && event.senderFrame.parent === null,
      ...(event.senderFrame ? { frameToken: event.senderFrame.frameToken } : {}),
    }),
    isTrusted: (facts) => isTrustedSender(facts, trusted),
    audit: gatewayAudit,
    now: () => Date.now(),
    newCorrelationId: () => randomUUID(),
    confirmations,
    containsSecret: (s) => detector.containsKnownSecret(s),
    databaseFailure(error, call) {
      const cause = connectionFailure(error);
      if (!cause) return null;
      log('error', 'memoria.conexion_perdida', { cause, ...call });
      // Los indicadores lo muestran enseguida, sin esperar al siguiente sondeo.
      void publishStatus();
      return DATABASE_LOST;
    },
  });

  const runtime: Runtime = {
    environment,
    events,
    confirmations,
    host,
    booted,
    core: () => core,
    dbProblem: () => ({ state: db.state, detail: db.detail }),
    audit,
    status,
    ensureHost,
    simulationSeed: () => (environment.name === 'test' ? TEST_SIMULATION_SEED : randomInt(1, 2 ** 31 - 1)),
    toRunView,
    log,
  };
  registerBackup(
    gateway,
    runtime,
    new ManualBackupService({
      environment,
      appVersion: app.getVersion(),
      runtimePassword: () => reveal('postgres.runtime'),
      storage: electronSafeStorage,
      detector,
    }),
  );
  const sessions = registerChannels(gateway, runtime, detector);

  return {
    trusted,
    runtime,
    ongoing: () => ({ ...sessions.ongoing(), demo: core?.orchestrator.active ?? false }),
    async shutdown() {
      clearInterval(poll);
      await sessions.dispose();
      await booted;
      await core?.orchestrator.shutdown().catch(() => undefined);
      await host.stop(2_000).catch(() => undefined);
      if (nativeServices && temps.isActive(hostTempKey))
        await temps.release(hostTempKey).catch(() => undefined);
      events.close();
      await audit({ actor: 'sistema', action: 'sistema.cierre' });
      await core?.memory.close().catch(() => undefined);
      await logger.close();
    },
  };
}
