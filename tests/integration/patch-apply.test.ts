// VT-10. Git y archivos reales en un directorio desechable. Dobles de ventanas y Memory.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  closeSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createIpcGateway } from '../../src/app/main/ipc/gateway';
import { registerPatchCopies } from '../../src/app/main/ipc/patch-copy';
import type { CoreServices, Runtime } from '../../src/app/main/runtime';
import { PatchBase, type PatchSource } from '../../src/app/main/services/patch-base';
import { copyFolder, digestCopy } from '../../src/app/main/services/patch-copy-files';
import { PatchReviewService } from '../../src/app/main/services/patch-review';
import { readGitSnapshot } from '../../src/modules/core/public';
import type { SettingRecord, SettingsRepository } from '../../src/modules/memory/public';
import {
  buildChildEnv,
  ConfirmationService,
  PathGuard,
  SecretDetector,
} from '../../src/modules/sentinel/public';
import { IpcChannel } from '../../src/shared/contracts/ipc/channels';
import { copyPermission, patchCopyInput } from '../../src/shared/contracts/ipc/patch-review';

const desktop = vi.hoisted(() => ({ folder: '', frame: 'f' }));
vi.mock('electron', () => ({
  BrowserWindow: { fromWebContents: () => ({}) },
  webContents: { fromId: () => ({ mainFrame: { frameToken: desktop.frame } }) },
  dialog: {
    showOpenDialog: async () => ({ canceled: false, filePaths: [desktop.folder] }),
    showMessageBox: async () => ({ response: 1 }),
  },
}));

const projectId = 'abce0000-0000-4000-8000-000000000001';
const origin = { webContentsId: 7, frameToken: 'f' };
const temp = realpathSync.native(tmpdir());
const original = 'inicio\nmedio\nfin\n';
const text = [
  '--- a/src/uno.ts',
  '+++ b/src/uno.ts',
  '@@ -1 +1 @@',
  '-inicio',
  '+omitido',
  '@@ -3 +3 @@',
  '-fin',
  '+cambio',
  '--- a/dos.ts',
  '+++ b/dos.ts',
  '@@ -1 +1 @@',
  '-inicio',
  '+otro',
].join('\n');
let dir: string, root: string, first: string, second: string;

function git(...args: string[]) {
  const env = buildChildEnv({
    base: process.env,
    tempDir: dir,
    set: {
      HOME: dir,
      USERPROFILE: dir,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: join(dir, 'sin-config'),
      GIT_OPTIONAL_LOCKS: '0',
      GIT_TERMINAL_PROMPT: '0',
    },
  });
  return spawnSync(
    'git',
    [
      '-c',
      'user.name=Prueba',
      '-c',
      'user.email=prueba@example.invalid',
      '-c',
      'core.autocrlf=false',
      '-c',
      'protocol.allow=never',
      ...args,
    ],
    { cwd: root, env, windowsHide: true, shell: false, encoding: 'utf8', timeout: 10000 },
  );
}

beforeEach(() => {
  dir = mkdtempSync(join(temp, 'nous-aplicar-'));
  root = join(dir, 'Proyecto de prueba');
  desktop.folder = join(dir, 'Copias');
  desktop.frame = 'f';
  mkdirSync(desktop.folder);
  mkdirSync(root);
  mkdirSync(join(root, 'src'));
  first = join(root, 'src', 'uno.ts');
  second = join(root, 'dos.ts');
  writeFileSync(first, original);
  writeFileSync(second, original);
  expect(git('init', '-q', '--template=', '-b', 'prueba').status).toBe(0);
  expect(git('add', '--', 'src/uno.ts', 'dos.ts').status).toBe(0);
  expect(git('commit', '-q', '-m', 'base').status).toBe(0);
});

afterEach(() => {
  if (dirname(dir) !== temp || !basename(dir).startsWith('nous-aplicar-') || realpathSync.native(dir) !== dir)
    throw new Error('Directorio de prueba inesperado.');
  rmSync(dir, { recursive: true, force: true });
});

async function setup(patch = text, selected = [2, 3]) {
  const state = { approve: () => true, afterWrite: () => {}, busy: false, active: projectId, persist: true };
  const records = new Map<string, SettingRecord>();
  const events: string[] = [];
  const settings: Pick<SettingsRepository, 'getForProject' | 'setProjectBatch'> = {
    async getForProject(_id, keys) {
      return [...records.values()].filter((row) => keys.includes(row.key)).map((row) => structuredClone(row));
    },
    async setProjectBatch(_id, entries, _via, updatedAt) {
      if (!state.persist) throw Error('Intención no registrada.');
      for (const entry of entries) records.set(entry.key, structuredClone({ ...entry, updatedAt }));
      if (readFileSync(first, 'utf8') !== original) state.afterWrite();
    },
  };
  const source: PatchSource = {
    guard: new PathGuard({ protectedExact: [], protectedRoots: [] }),
    snapshot: (path, paths, local) =>
      readGitSnapshot(
        async (args) => {
          const result = git(...args);
          return { code: result.status ?? -1, stdout: result.stdout, diagnostic: Boolean(result.stderr) };
        },
        path,
        paths,
        local,
      ),
  };
  const projects = [{ id: projectId, name: 'Prueba', path: root }];
  const core = {
    patchBase: source,
    memory: { settings },
    projects: {
      list: async () => projects,
      get: async () => projects[0],
      forConfirmation: async () => ({ version: 1 }),
    },
    preferences: { activeProject: async () => state.active },
    auditService: {
      record: async ({ action }: { action: string }) => {
        events.push(action);
      },
    },
  } as unknown as CoreServices;
  const detector = new SecretDetector();
  const review = new PatchReviewService(detector);
  const base = new PatchBase(detector, () => 5);
  let sequence = 0;
  const confirmations = new ConfirmationService({
    clock: { now: () => 10 },
    crypto: { sha256: digestCopy, randomToken: () => 'permiso-de-prueba-' + ++sequence },
    ttlMs: 1000,
    audit: (e) => events.push(e.action + '.' + e.event),
    prompt: {
      confirm: async (_origin, spec) =>
        spec.title === 'Guardar respaldo antes de aplicar' ||
        (spec.title === 'Aplicar al proyecto · Escritura local' && state.approve()),
    },
  });
  const rt = {
    confirmations,
    environment: { environmentRoot: join(dir, 'entorno'), runRoot: join(dir, 'run') },
  } as unknown as Runtime;
  function start() {
    const handlers = new Map<string, (event: undefined, ...args: unknown[]) => Promise<unknown>>();
    const gateway = createIpcGateway<undefined>({
      registrar: { handle: (key, listener) => handlers.set(key, listener) },
      senderFacts: () => ({ ...origin, isMainFrame: true, frameUrl: 'nous://app/' }),
      isTrusted: () => true,
      audit: () => {},
      now: () => 0,
      newCorrelationId: () => 'corr',
      confirmations,
    });
    registerPatchCopies(
      gateway,
      rt,
      (_id, work) => work(core),
      detector,
      base,
      review,
      async () => state.busy,
    );
    return async (channel: string, args: unknown) => handlers.get(channel)?.(undefined, args);
  }
  const call = start();
  const request = { projectId, text: patch, verifyHead: true, verifyWorktree: true };
  const preview = review.preview(request, 'corr');
  if (!preview.ok) throw Error('Diff inválido.');
  const reference = await base.check(
    source,
    projects,
    origin,
    request,
    preview.value,
    'corr',
    async () => true,
  );
  if (!reference.ok) throw Error(reference.error.message);
  const input = patchCopyInput.parse({
    projectId,
    text: patch,
    selected,
    reference: reference.value,
    applyToProject: true,
  });
  const issued = (await call(IpcChannel.patchCopyConfirm, input)) as { value?: unknown };
  const order = { input, ...copyPermission.parse(issued.value) };
  const folder = join(desktop.folder, copyFolder(input.reference.id));
  return {
    state,
    events,
    folder,
    records,
    order,
    start,
    apply: (data = order) => call(IpcChannel.patchCopyApply, data),
  };
}

it('[RF-PROJ-010] [RN-002] aplica únicamente los bloques aprobados después del respaldo y sin preparar el índice', async () => {
  const { state, apply, events, folder, records } = await setup();
  let ready = false;
  state.approve = () => {
    ready =
      readFileSync(join(folder, 'antes-1.txt'), 'utf8') === original &&
      readFileSync(first, 'utf8') === original;
    return ready;
  };
  const head = git('rev-parse', 'HEAD').stdout;
  const ignored = join(root, 'sin seguimiento.ts');
  writeFileSync(ignored, 'pendiente');
  expect(await apply()).toMatchObject({
    ok: true,
    value: { status: 'verificada', application: { status: 'aplicada' } },
  });
  expect(ready).toBe(true);
  expect(readFileSync(first, 'utf8')).toBe('inicio\nmedio\ncambio\n');
  expect(readFileSync(second, 'utf8')).toBe('otro\nmedio\nfin\n');
  expect(readFileSync(ignored, 'utf8')).toBe('pendiente');
  expect(git('diff', '--cached', '--name-only').stdout).toBe('');
  expect(git('rev-parse', 'HEAD').stdout).toBe(head);
  expect(git('diff', '--name-only').stdout).toBe('dos.ts\nsrc/uno.ts\n');
  expect(events).toContain('cambios.aplicar_proyecto.consumida');
  expect(events).toContain('cambios.aplicacion_aprobada');
  expect(JSON.stringify([...records.values()])).not.toContain('medio');
  expect(await apply()).toMatchObject({ ok: false, error: { code: 'E-POLICY' } });
});

it('[RN-027] la primera confirmación no permite escribir si se rechaza la segunda', async () => {
  const { state, apply, events } = await setup();
  state.approve = () => false;
  expect(await apply()).toMatchObject({ ok: true, value: { status: 'verificada' } });
  expect(events).toContain('cambios.aplicacion_rechazada');
  expect(readFileSync(first, 'utf8')).toBe(original);
  expect(readFileSync(second, 'utf8')).toBe(original);
});

it('[RF-SENTINEL-003] no se puede ampliar la selección tras la autorización del respaldo', async () => {
  const { order, apply, folder } = await setup();
  expect(await apply({ ...order, input: { ...order.input, selected: [1, 2, 3] } })).toMatchObject({
    ok: false,
    error: { code: 'E-POLICY' },
  });
  expect(existsSync(folder)).toBe(false);
  expect(readFileSync(first, 'utf8')).toBe(original);
});

it.each(['rama', 'editor', 'respaldo', 'enlace', 'ocupado', 'marco', 'proyecto', 'diario', 'fusión'])(
  '[RF-PROJ-008] [RN-003] rechaza un cambio durante la confirmación (%s)',
  async (change) => {
    const { state, apply, folder } = await setup();
    const outside = join(dir, 'externo.ts');
    writeFileSync(outside, original);
    state.approve = () => {
      if (change === 'rama') git('switch', '-q', '-c', 'otra');
      if (change === 'editor') writeFileSync(second, 'dato externo');
      if (change === 'respaldo') writeFileSync(join(folder, 'antes-1.txt'), 'alterado');
      if (change === 'enlace') {
        renameSync(join(root, 'src'), join(dir, 'apartado'));
        symlinkSync(join(dir, 'apartado'), join(root, 'src'), 'junction');
      }
      if (change === 'ocupado') state.busy = true;
      if (change === 'marco') desktop.frame = 'otro';
      if (change === 'proyecto') state.active = 'otro';
      if (change === 'diario') state.persist = false;
      if (change === 'fusión') writeFileSync(join(root, '.git', 'MERGE_HEAD'), 'pendiente');
      return true;
    };
    const result = await apply();
    if (change === 'respaldo')
      expect(result).toMatchObject({
        ok: true,
        value: { status: 'alterada', application: { status: 'previa' } },
      });
    else expect(result).toMatchObject({ ok: false });
    expect(readFileSync(first, 'utf8')).toBe(original);
    expect(readFileSync(second, 'utf8')).toBe(change === 'editor' ? 'dato externo' : original);
    expect(readFileSync(outside, 'utf8')).toBe(original);
  },
);

it.each(['de solo lectura', 'abierto en otro programa'])(
  '[RF-PROJ-010] si el segundo archivo está %s, no se aplica ninguno',
  async (obstacle) => {
    const { state, apply } = await setup();
    let handle: number | undefined;
    state.approve = () => {
      if (obstacle === 'de solo lectura') chmodSync(second, 0o444);
      else handle = openSync(second, 'r');
      return true;
    };
    try {
      expect(await apply()).toMatchObject({
        ok: true,
        value: { status: 'verificada', application: { status: 'previa' } },
      });
    } finally {
      if (handle !== undefined) closeSync(handle);
      chmodSync(second, 0o666);
    }
    expect(readFileSync(first, 'utf8')).toBe(original);
    expect(readFileSync(second, 'utf8')).toBe(original);
    expect(readdirSync(join(root, 'src'))).toEqual(['uno.ts']);
  },
);

it('[RF-PROJ-010] una ruta dinámica se toma al pie de la letra, no como comodín de Git', async () => {
  const route = join(root, 'app', '(auth)', '[id]', 'page.tsx');
  const decoy = join(root, 'app', '(auth)', 'i', 'page.tsx');
  for (const file of [route, decoy]) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, original);
  }
  // La carpeta «i» coincide con el patrón [id], pero la exclusión no alcanza a la ruta dinámica.
  writeFileSync(join(root, '.gitignore'), 'i/\n');
  expect(git('add', '-f', '--', 'app', '.gitignore').status).toBe(0);
  expect(git('commit', '-q', '-m', 'rutas').status).toBe(0);
  const name = 'app/(auth)/[id]/page.tsx';
  const { apply } = await setup(`--- a/${name}\n+++ b/${name}\n@@ -3 +3 @@\n-fin\n+cambio`, [1]);
  expect(await apply()).toMatchObject({ ok: true, value: { application: { status: 'aplicada' } } });
  expect(readFileSync(route, 'utf8')).toBe('inicio\nmedio\ncambio\n');
  expect(readFileSync(decoy, 'utf8')).toBe(original);
});

it('[RN-003] un temporal preexistente nunca se reemplaza ni se borra', async () => {
  const { state, apply, order } = await setup();
  const reserved = join(root, 'src', '.nous-' + order.input.reference.id + '-1.tmp');
  state.approve = () => {
    writeFileSync(reserved, 'ajeno');
    return true;
  };
  expect(await apply()).toMatchObject({ ok: true, value: { application: { status: 'previa' } } });
  expect(readFileSync(reserved, 'utf8')).toBe('ajeno');
  expect(readFileSync(first, 'utf8')).toBe(original);
});

it('[RF-PROJ-010] [RF-PROJ-014] clasifica una interrupción parcial al reabrir y no la repite', async () => {
  const { state, apply, start } = await setup();
  state.afterWrite = () => {
    throw Error('Interrupción sintética.');
  };
  expect(await apply()).toMatchObject({ ok: false });
  state.afterWrite = () => {};
  const restarted = start();
  const check = () => restarted(IpcChannel.patchCopyCheck, { projectId });
  expect(await check()).toMatchObject({
    ok: true,
    value: {
      application: {
        status: 'parcial',
        files: [
          { path: 'src/uno.ts', state: 'aplicada' },
          { path: 'dos.ts', state: 'previa' },
        ],
      },
    },
  });
  expect(readFileSync(second, 'utf8')).toBe(original);
  const link = join(dir, 'sustituto');
  linkSync(second, link);
  expect(await check()).toMatchObject({ ok: true, value: { application: { status: 'conflicto' } } });
  expect(readFileSync(link, 'utf8')).toBe(original);
});
