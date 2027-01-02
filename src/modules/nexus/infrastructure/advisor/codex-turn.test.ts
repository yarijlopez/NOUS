// Transcripciones sintéticas del contrato estable de Codex App Server 0.174.0.
import { describe, expect, it, vi } from 'vitest';
import { codexArgs, CodexProtocol } from './codex';
import type { Profile } from './profile';
import { Failure, type Pipe } from './transport';

const profile: Profile = {
  provider: 'codex',
  root: 'C:\\local',
  cwd: 'C:\\local\\w',
  config: 'C:\\local\\perfil',
  exe: 'C:\\cli.exe',
  env: {},
};
const features = Object.fromEntries(
  codexArgs
    .filter((arg) => arg.startsWith('features.'))
    .map((arg) => {
      const [name, value] = arg.slice('features.'.length).split('=');
      return [name, value === 'true'];
    }),
);
const preflight = [
  { id: 1, result: { codexHome: profile.config } },
  {
    id: 2,
    result: {
      origins: {},
      config: {
        features,
        skills: { bundled: { enabled: false }, include_instructions: false },
        sandbox_mode: 'read-only',
        approval_policy: 'on-request',
        web_search: 'disabled',
        analytics: { enabled: false },
        mcp_servers: {},
        plugins: {},
        model_providers: {},
        project_doc_max_bytes: 0,
        cli_auth_credentials_store: 'file',
        include_environment_context: false,
        history: { persistence: 'none' },
        chatgpt_base_url: 'https://chatgpt.com/backend-api/',
      },
    },
  },
  { id: 3, result: { account: { type: 'chatgpt' } } },
  { id: 4, result: { data: [{ cwd: profile.cwd, skills: [], errors: [] }] } },
  {
    id: 5,
    result: {
      rateLimits: {
        planType: 'plus',
        primary: { usedPercent: 10, windowDurationMins: 300, resetsAt: Math.floor(Date.now() / 1000) + 3600 },
        credits: { hasCredits: false, unlimited: false },
      },
    },
  },
];
const policy = {
  approvalPolicy: 'on-request',
  approvalsReviewer: 'user',
  cwd: profile.cwd,
  modelProvider: 'openai',
};
const thread = { id: 'a', ephemeral: true, turns: [], cwd: profile.cwd, modelProvider: 'openai' };
const settings = {
  ...policy,
  thread,
  instructionSources: [],
  sandbox: { type: 'readOnly', networkAccess: false },
};
const session = { id: 6, result: settings };
const turn = { id: 'b', status: 'inProgress', items: [], error: null };
const started = { id: 7, result: { turn } };
const ids = { threadId: 'a', turnId: 'b' };
const answer = {
  method: 'item/completed',
  params: { ...ids, item: { type: 'agentMessage', text: 'Respuesta', phase: 'final_answer' } },
};
const end = (status: string, items: unknown[] = []) => ({
  method: 'turn/completed',
  params: { threadId: 'a', turn: { ...turn, status, items } },
});
const done = end('completed');
const cancelled = end('interrupted');
const ack = { id: 8, result: {} };
const prompt = 'pregunta de prueba';

function fixture(events: unknown[], pre: unknown[] = preflight) {
  const frames = [...pre, ...events];
  const sent: unknown[] = [];
  const reading = Promise.withResolvers<undefined>();
  let cancel: (() => unknown) | undefined;
  const pipe: Pipe = {
    async send(data) {
      sent.push(data);
    },
    async read() {
      if (!frames.length) throw new Failure('E-PROVIDER');
      const frame = frames.shift();
      if (frame instanceof Promise) reading.resolve(undefined);
      return typeof frame === 'function' ? frame() : frame;
    },
    onCancel(handler) {
      cancel = handler;
    },
  };
  const ask = async (checkQuota = true) => {
    const client = await CodexProtocol.connect(pipe, profile);
    await client.activeSkills(profile.cwd);
    if (checkQuota) await client.readQuota();
    return client.ask(profile, prompt, async () => undefined);
  };
  return { ask, sent, reading: reading.promise, cancel: () => cancel?.() };
}

describe('Hilo de texto de Codex', () => {
  it.each([true, false])(
    '[RF-SENTINEL-021] al cancelar entre aviso y respuesta solo interrumpe un turno validado (coincide %s)',
    async (matches) => {
      const pending = Promise.withResolvers<unknown>();
      const notice = { method: 'turn/started', params: { threadId: ids.threadId, turn } };
      const f = fixture([session, notice, pending.promise, ack, cancelled]);
      const result = f.ask();
      await f.reading;
      const beforeCancel = f.sent.length;
      await f.cancel();
      await f.cancel();
      expect(f.sent.at(-1)).toMatchObject({ method: 'turn/start' });
      pending.resolve(matches ? started : { id: 7, result: { turn: { ...turn, id: 'otro' } } });
      await expect(result).rejects.toMatchObject({ code: matches ? 'E-CANCELLED' : 'E-CONFIG' });
      expect(f.sent.slice(beforeCancel)).toEqual(
        matches ? [{ id: 8, method: 'turn/interrupt', params: ids }] : [],
      );
    },
  );
  const skillsNotice =
    'Under-development features enabled: skip_host_skill_discovery. Under-development features are incomplete and may behave unpredictably. To suppress this warning, set `suppress_unstable_features_warning = true` in ' +
    profile.config +
    '\\config.toml.';
  const codeNotice =
    'Code Mode is unavailable because code-mode host is disabled. Code mode will fail closed; enable `features.code_mode_host` and install `codex-code-mode-host`.';
  const warning = (message: string, threadId: string | null = 'a') => ({
    method: 'warning',
    params: { message, threadId },
  });
  it('[RF-NEXUS-020] reconoce los dos avisos previstos de las restricciones del hilo local', async () => {
    const f = fixture([session, warning(skillsNotice), warning(codeNotice), started, answer, done]);
    await expect(f.ask()).resolves.toMatchObject({ ok: true, text: 'Respuesta' });
  });
  it.each([
    [warning('Se cambió la política')],
    [warning(skillsNotice + ' otro aviso')],
    [warning(skillsNotice.replace(profile.config, 'C:\\otro'))],
    [warning(codeNotice, 'ajeno')],
    [warning(codeNotice, null)],
    [warning(codeNotice), warning(codeNotice)],
    [warning(skillsNotice.replace('skip_host_skill_discovery', 'other'))],
  ])(
    '[RF-NEXUS-020] bloquea avisos ajenos, desconocidos o duplicados del proveedor (%#)',
    async (...events) => {
      const f = fixture([session, ...events, started, answer, done]);
      await expect(f.ask()).rejects.toMatchObject({ code: 'E-CONFIG' });
    },
  );
  it('[RF-CORTEX-015] exige una lectura de cuota incluso al invocar ask directamente', async () => {
    const f = fixture([session, started, answer, done]);
    await expect(f.ask(false)).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(JSON.stringify(f.sent)).not.toMatch(/thread\/start|turn\/start/);
  });
  it.each([
    {
      method: 'account/updated',
      params: { authMode: 'chatgpt', planType: 'self_serve_business_usage_based' },
    },
    { method: 'account/updated', params: { authMode: 'chatgpt' } },
    {
      method: 'account/rateLimits/updated',
      params: { rateLimits: { limitId: 'codex', primary: { usedPercent: 100 } } },
    },
  ])('[RF-CORTEX-015] invalida la cuota ante $method mientras se crea el hilo %#', async (event) => {
    const f = fixture([event, session, started, answer, done]);
    await expect(f.ask()).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(f.sent.at(-1)).toMatchObject({ id: 6, method: 'thread/start' });
    expect(JSON.stringify(f.sent)).not.toContain(prompt);
  });
  it('[RF-CORTEX-015] vuelve a comprobar la vigencia al completar thread/start', async () => {
    vi.useFakeTimers();
    try {
      const f = fixture([
        () => {
          vi.advanceTimersByTime(900000);
          return session;
        },
        started,
        answer,
        done,
      ]);
      await expect(f.ask()).rejects.toMatchObject({ code: 'E-CONFIG' });
      expect(f.sent.at(-1)).toMatchObject({ method: 'thread/start' });
      expect(JSON.stringify(f.sent)).not.toContain(prompt);
    } finally {
      vi.useRealTimers();
    }
  });
  it.each([
    { sandbox: { type: 'readOnly' } },
    { sandbox: { type: 'readOnly', networkAccess: true } },
    { instructionSources: undefined },
    { instructionSources: ['reglas'] },
    { approvalsReviewer: 'auto_review' },
    { thread: { ...thread, ephemeral: false } },
    { thread: { ...thread, cwd: 'C:\\otro' } },
    { thread: { ...thread, turns: [turn] } },
  ])('[RF-NEXUS-009] bloquea el texto si el hilo no acredita la política %#', async (patch) => {
    const f = fixture([{ id: 6, result: { ...settings, ...patch } }, started, answer, done]);
    await expect(f.ask()).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(JSON.stringify(f.sent)).not.toContain(prompt);
  });
  it.each(['configWarning', 'guardianWarning', 'hook/started', 'mcpServer/startupStatus/updated'])(
    '[RF-NEXUS-020] bloquea %s antes de enviar la pregunta',
    async (method) => {
      const f = fixture([session, started, answer, done], [{ method, params: {} }, ...preflight]);
      await expect(f.ask()).rejects.toMatchObject({ code: 'E-CONFIG' });
      expect(JSON.stringify(f.sent)).not.toContain(prompt);
    },
  );
  it('[RF-NEXUS-010] acepta notificaciones administrativas y de inicio adelantadas del mismo hilo', async () => {
    const f = fixture([
      { method: 'remoteControl/status/changed', params: { status: 'disabled' } },
      { method: 'thread/started', params: { thread } },
      session,
      { method: 'turn/started', params: { threadId: 'a', turn } },
      started,
      {
        method: 'thread/settings/updated',
        params: { threadId: 'a', threadSettings: { ...policy, sandboxPolicy: settings.sandbox } },
      },
      { method: 'item/agentMessage/delta', params: { ...ids, delta: 'Respuesta' } },
      answer,
      done,
    ]);
    await expect(f.ask()).resolves.toMatchObject({ ok: true, text: 'Respuesta' });
  });
  it.each([
    { method: 'thread/started', params: { thread: { ...thread, id: 'otro' } } },
    { method: 'turn/started', params: { threadId: 'a', turn: { ...turn, id: 'otro' } } },
    { method: 'item/agentMessage/delta', params: { ...ids, threadId: 'otro' } },
    { method: 'item/started', params: { ...ids, item: { type: 'commandExecution' } } },
    {
      method: 'thread/settings/updated',
      params: { threadId: 'a', threadSettings: { ...policy, sandboxPolicy: { type: 'dangerFullAccess' } } },
    },
    { method: 'account/updated', params: { authMode: 'apikey' } },
    { method: 'item/commandExecution/outputDelta', params: ids },
    { method: 'item/fileChange/patchUpdated', params: ids },
    { method: 'item/mcpToolCall/progress', params: ids },
    { method: 'hook/completed', params: ids },
    { method: 'configWarning', params: {} },
    end('completed', [{ type: 'fileChange' }]),
    end('completed', [{ type: 'userMessage', content: [{ type: 'skill', name: 'externa' }] }]),
    end('completed', [{ type: 'agentMessage', text: 'algo', memoryCitation: { entries: [] } }]),
  ])('[RF-NEXUS-020] rechaza avisos, actividad o identidad incompatible en $method', async (event) => {
    const f = fixture([session, started, answer, event, done]);
    await expect(f.ask()).rejects.toMatchObject({ code: 'E-CONFIG' });
  });
  it('[RF-NEXUS-010] conserva el motivo de límite sin exponer el mensaje del proveedor', async () => {
    const failure = {
      method: 'error',
      params: { ...ids, error: { codexErrorInfo: 'usageLimitExceeded', message: 'detalle interno' } },
    };
    await expect(fixture([session, started, failure]).ask()).rejects.toMatchObject({
      code: 'E-RATE',
      message: expect.not.stringContaining('detalle interno'),
    });
  });
  it('[RF-NEXUS-010] un fragmento parcial no sustituye a una respuesta final', async () => {
    const partial = {
      method: answer.method,
      params: { ...ids, item: { ...answer.params.item, phase: 'partial_answer' } },
    };
    await expect(fixture([session, started, partial, done]).ask()).rejects.toMatchObject({
      code: 'E-PROVIDER',
    });
  });
});

describe('Interrupción con el turno de Codex aún en curso', () => {
  it.each([
    { events: [ack, cancelled], code: 'E-CANCELLED' },
    {
      events: [cancelled, { method: 'thread/status/changed', params: { threadId: 'a' } }, ack],
      code: 'E-CANCELLED',
    },
    { events: [cancelled], code: 'E-PROVIDER' },
    { events: [ack], code: 'E-PROVIDER' },
    { events: [ack, ack, cancelled], code: 'E-PROVIDER' },
    { events: [{ id: 9, result: {} }, cancelled], code: 'E-PROVIDER' },
    { events: [{ id: 8, result: { unexpected: true } }, cancelled], code: 'E-PROVIDER' },
    { events: [ack, answer, done], code: 'E-PROVIDER' },
    { events: [ack, { ...cancelled, params: { ...cancelled.params, threadId: 'otro' } }], code: 'E-CONFIG' },
  ])('[RF-SENTINEL-021] exige acuse y cierre del mismo turno %#', async ({ events, code }) => {
    const pending = Promise.withResolvers<unknown>();
    const f = fixture([session, started, pending.promise, ...events.slice(1)]);
    const result = f.ask();
    await f.reading;
    await f.cancel();
    await f.cancel();
    expect(f.sent.slice(-2)).toEqual([
      expect.objectContaining({ id: 7, method: 'turn/start' }),
      { id: 8, method: 'turn/interrupt', params: ids },
    ]);
    pending.resolve(events[0]);
    await expect(result).rejects.toMatchObject({ code });
  });
});
