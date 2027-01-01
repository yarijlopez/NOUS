import { describe, it, expect, vi } from 'vitest';
import {
  AdvisorAskSchema,
  AdvisorFrameSchema,
  AdvisorResultSchema,
  AdvisorStatusSchema,
  type AdvisorFrame,
} from '../../../../shared/contracts/advisor/v1';
import { claudeArgs, claudeAuthenticated, checkClaude, askClaude, claudeSettings } from './claude';
import { codexArgs, CodexProtocol, isolateSkills } from './codex';
import { cases, report, revision, validRecord } from './evidence';
import { paths, type Profile } from './profile';
import { loginArguments } from './login';
import { runAdvisor, sensitivePrompt, type AdvisorServices } from './runtime';
import { SecretDetector } from '../../../sentinel/public';
import { decodeFrames, Failure, type Pipe } from './transport';

const projectId = '00000000-0000-4000-8000-000000000001';
const profile: Profile = {
  provider: 'codex',
  root: 'C:\\nous',
  cwd: 'C:\\w',
  config: 'C:\\isolated',
  exe: 'C:\\cli.exe',
  env: {},
};
const req: Extract<AdvisorFrame, { type: 'ask' }> = {
  v: 1,
  type: 'ask',
  environmentRoot: profile.root,
  tempDir: 'C:\\tmp',
  exe: profile.exe,
  data: { projectId, provider: 'codex', prompt: 'Pregunta filtrada' },
};
class Transcript implements Pipe {
  readonly sent: unknown[] = [];
  interrupt: (() => unknown) | undefined;
  constructor(private readonly frames: unknown[]) {}
  async send(data: unknown) {
    this.sent.push(data);
  }
  async read() {
    if (!this.frames.length) throw new Failure('E-PROVIDER');
    return this.frames.shift();
  }
  onCancel(handler: () => unknown) {
    this.interrupt = handler;
  }
}
function protocolConfig() {
  const settings = codexArgs
    .filter((arg) => arg.startsWith('features.'))
    .map((s) => s.slice('features.'.length).split('='));
  return {
    config: {
      features: Object.fromEntries(settings.map(([key, state]) => [key, state === 'true'])),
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
    origins: {},
  };
}
function codexTranscript(after: unknown[] = [], conf = protocolConfig()) {
  return new Transcript([
    { id: 1, result: { codexHome: profile.config } },
    { id: 2, result: conf },
    { id: 3, result: { account: { type: 'chatgpt' } } },
    { id: 4, result: { data: [{ cwd: profile.cwd, skills: [], errors: [] }] } },
    {
      id: 5,
      result: {
        rateLimits: {
          planType: 'plus',
          primary: {
            usedPercent: 10,
            windowDurationMins: 300,
            resetsAt: Math.floor(Date.now() / 1000) + 3600,
          },
          credits: { hasCredits: false, unlimited: false },
        },
      },
    },
    {
      id: 6,
      result: {
        thread: { id: 't', ephemeral: true, turns: [], cwd: profile.cwd, modelProvider: 'openai' },
        approvalPolicy: 'on-request',
        approvalsReviewer: 'user',
        instructionSources: [],
        sandbox: { type: 'readOnly', networkAccess: false },
        cwd: profile.cwd,
        modelProvider: 'openai',
      },
    },
    { id: 7, result: { turn: { id: 'u', status: 'inProgress', items: [], error: null } } },
    ...after,
  ]);
}
const completion = {
  method: 'turn/completed',
  params: { threadId: 't', turn: { id: 'u', status: 'completed', items: [], error: null } },
};
const output = {
  method: 'item/completed',
  params: { threadId: 't', turnId: 'u', item: { type: 'agentMessage', text: 'respuesta' } },
};
const tokenEvent = {
  method: 'thread/tokenUsage/updated',
  params: { threadId: 't', turnId: 'u', tokenUsage: { total: { inputTokens: 22, outputTokens: 8 } } },
};
async function query(pipe: Pipe) {
  const p = await CodexProtocol.connect(pipe, profile);
  await p.activeSkills(profile.cwd);
  await p.readQuota();
  return p.ask(profile, 'hola', async () => undefined);
}
const control = (id: string, obj: unknown) => ({
  type: 'control_response',
  response: { subtype: 'success', request_id: id, response: obj },
});
const preflight = [
  control('1', {
    commands: [],
    current_permission_mode: 'dontAsk',
    claude_code_version: '2.1.358',
    analytics_disabled: true,
    remote_control_auto_enable: false,
  }),
  control('2', { mcpServers: [] }),
  control('3', { effective: claudeSettings, sources: [{ source: 'flagSettings' }] }),
];
const init = {
  type: 'system',
  subtype: 'init',
  session_id: 's',
  tools: [],
  mcp_servers: [],
  plugins: [],
  skills: [],
  slash_commands: [],
  permissionMode: 'dontAsk',
};
const final = {
  type: 'result',
  subtype: 'success',
  session_id: 's',
  is_error: false,
  result: 'respuesta',
  usage: { input_tokens: 10, cache_read_input_tokens: 4, cache_creation_input_tokens: 1, output_tokens: 7 },
};
describe('[RF-NEXUS-002] consulta de texto aislada', () => {
  it.each(['revocada', 'caducada', 'vigente'])(
    '[RF-NEXUS-020] Claude comprueba la aprobación y cuota antes de enviar con autorización %s',
    async (scenario) => {
      const now = Date.now();
      const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
      try {
        const window = { utilization: 10, resets_at: new Date(now + 3600000).toISOString() };
        const pipe = new Transcript([
          ...preflight,
          control('quota', {
            subscription_type: 'pro',
            rate_limits_available: true,
            rate_limits: { five_hour: window, seven_day: window, extra_usage: { is_enabled: false } },
          }),
          init,
          final,
        ]);
        let reads = 0;
        const result = await runAdvisor(
          { ...req, data: { ...req.data, provider: 'claude-code' } },
          new AbortController().signal,
          {
            login: vi.fn(),
            profile: async () => ({ ...profile, provider: 'claude-code' }),
            capture: async (_, args) =>
              args[0] === '--version'
                ? '2.1.358 (Claude Code)'
                : JSON.stringify({
                    loggedIn: true,
                    apiProvider: 'firstParty',
                    configDirectory: profile.config,
                    authMethod: 'claude.ai',
                    analyticsDisabled: true,
                  }),
            evidence: async () => {
              if (++reads === 2) {
                if (scenario === 'revocada') return 'unsigned';
                if (scenario === 'caducada') clock.mockReturnValue(now + 900000);
              }
              return 'verified';
            },
            withCli: async (_, _args, _signal, work) =>
              work(
                pipe,
                decodeFrames(
                  (async function* () {
                    yield Buffer.from('');
                  })(),
                ),
              ),
          },
        );
        expect(reads).toBe(2);
        expect(JSON.stringify(pipe.sent).includes(req.data.prompt)).toBe(scenario === 'vigente');
        expect(result.data).toMatchObject(
          scenario === 'vigente' ? { ok: true } : { ok: false, code: 'E-CONFIG' },
        );
      } finally {
        clock.mockRestore();
      }
    },
  );
  it.each(['codex', 'claude-code'] as const)(
    '[RF-NEXUS-004] %s revalida la sesión sin emitir consultas ni aprobar aislamiento',
    async (provider) => {
      const target = { projectId, provider };
      const login = { ...req, type: 'login' as const, data: target };
      expect(AdvisorFrameSchema.safeParse({ ...login, data: { ...target, prompt: 'x' } }).success).toBe(
        false,
      );
      const p = { ...profile, provider };
      let connected = false;
      const launch = vi.fn(async () => {
        connected = true;
      });
      const pipes: Transcript[] = [];
      const services: AdvisorServices = {
        login: launch,
        profile: async () => p,
        evidence: async () => 'missing',
        capture: async (_, args) =>
          args[0] === '--version'
            ? provider === 'codex'
              ? 'codex-cli 0.174.0'
              : '2.1.358 (Claude Code)'
            : JSON.stringify({
                loggedIn: connected,
                apiProvider: 'firstParty',
                configDirectory: p.config,
                authMethod: connected ? 'claude.ai' : 'none',
                analyticsDisabled: true,
                email: 'canario-local',
              }),
        withCli: async (_, _args, _signal, work) => {
          const pipe =
            provider === 'codex'
              ? new Transcript([
                  { id: 1, result: { codexHome: p.config } },
                  { id: 2, result: protocolConfig() },
                  {
                    id: 3,
                    result: { account: connected ? { type: 'chatgpt', email: 'canario-local' } : null },
                  },
                  { id: 4, result: { data: [{ cwd: p.cwd, skills: [], errors: [] }] } },
                  {
                    id: 5,
                    result: {
                      rateLimits: {
                        primary: { usedPercent: 93, windowDurationMins: 300, resetsAt: 2100000000 },
                      },
                    },
                  },
                ])
              : new Transcript([
                  ...preflight,
                  control('quota', {
                    subscription_type: 'pro',
                    rate_limits_available: true,
                    rate_limits: { five_hour: { utilization: 93, resets_at: null } },
                  }),
                ]);
          pipes.push(pipe);
          return work(
            pipe,
            decodeFrames(
              (async function* () {
                yield Buffer.from('');
              })(),
            ),
          );
        },
      };
      const ctrl = new AbortController();
      const inspect = () => runAdvisor({ ...login, type: 'status' }, ctrl.signal, services);
      expect((await inspect()).data).toMatchObject({ authentication: 'requerida', available: false });
      const access = await runAdvisor(login, ctrl.signal, services);
      expect(access.data).toMatchObject({ authentication: 'desconocida', available: false });
      const result = await inspect();
      expect(launch).toHaveBeenCalledExactlyOnceWith(p, ctrl.signal);
      expect(result).toMatchObject({
        type: 'status',
        data: {
          provider,
          authentication: 'correcta',
          isolation: 'pendiente',
          available: false,
          quota: { windows: [{ usedPercent: 93, durationMins: 300 }] },
        },
      });
      expect(JSON.stringify(result)).not.toContain('canario-local');
      expect(launch).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(pipes.map((pipe) => pipe.sent))).not.toMatch(
        /thread\/start|turn\/start|"type":"user"/,
      );
      connected = false;
      launch.mockImplementation(async () => {});
      await runAdvisor(login, ctrl.signal, services);
      expect((await inspect()).data).toMatchObject({
        authentication: 'requerida',
        available: false,
      });
      ctrl.abort();
      expect((await runAdvisor(login, ctrl.signal, services)).data).toMatchObject({
        authentication: 'desconocida',
        available: false,
      });
      expect(launch).toHaveBeenCalledTimes(2);
    },
  );
  it('[RF-SENTINEL-022] la vista previa ya filtrada pasa sin ampliar los datos compartidos', () => {
    const detector = new SecretDetector();
    const canary = ['api_key', 'marcador_de_prueba'].join('=');
    expect(sensitivePrompt(canary, detector)).toBe(true);
    const clean = detector.redact(canary).text;
    expect(sensitivePrompt(clean, detector)).toBe(false);
    expect(sensitivePrompt(clean + '-adicional', detector)).toBe(true);
  });
  it('[RF-NEXUS-010] permite renovar un espacio desactivado sin abrir un turno ni revelar el error', async () => {
    const pipes: Transcript[] = [];
    const services: AdvisorServices = {
      login: vi.fn(),
      profile: async () => profile,
      capture: async () => 'codex-cli 0.174.0',
      evidence: async () => 'verified',
      withCli: async (_, _args, _signal, work) => {
        const pipe = new Transcript([
          { id: 1, result: { codexHome: profile.config } },
          { id: 2, result: protocolConfig() },
          { id: 3, result: { account: { type: 'chatgpt' } } },
          { id: 4, result: { data: [{ cwd: profile.cwd, errors: [], skills: [] }] } },
          {
            id: 5,
            error: { code: -32603, message: 'HTTP 402 Payment Required deactivated_workspace privado' },
          },
        ]);
        pipes.push(pipe);
        return work(
          pipe,
          decodeFrames(
            (async function* () {
              yield Buffer.from('');
            })(),
          ),
        );
      },
    };
    const signal = new AbortController().signal;
    const status = await runAdvisor(
      { ...req, type: 'status', data: { projectId, provider: 'codex' } },
      signal,
      services,
    );
    expect(AdvisorResultSchema.parse(status).data).toMatchObject({
      authentication: 'requerida',
      available: false,
      detail: expect.stringContaining('desactivado'),
    });
    const ask = await runAdvisor(req, signal, services);
    expect(ask.data).toMatchObject({ ok: false, code: 'E-AUTH' });
    expect(JSON.stringify([status, ask])).not.toContain('privado');
    expect(services.login).not.toHaveBeenCalled();
    for (const pipe of pipes)
      expect(JSON.stringify(pipe.sent)).not.toMatch(/thread\/start|turn\/start|Pregunta filtrada/);
  });
  it('[RF-NEXUS-020] no transmite el texto si queda una Skill activa tras aplicar exclusiones', async () => {
    const pipes = [0, 1].map(
      () =>
        new Transcript([
          { id: 1, result: { codexHome: profile.config } },
          { id: 2, result: protocolConfig() },
          { id: 3, result: { account: { type: 'chatgpt' } } },
          {
            id: 4,
            result: {
              data: [{ cwd: profile.cwd, errors: [], skills: [{ enabled: true, name: 'externa' }] }],
            },
          },
        ]),
    );
    let index = 0;
    const services: AdvisorServices = {
      login: async () => {
        throw Error('Acceso inesperado');
      },
      profile: async () => profile,
      capture: async () => 'codex-cli 0.174.0',
      evidence: async () => 'verified',
      withCli: async (_, args, _signal, work) => {
        const pipe = pipes[index++];
        if (!pipe) throw new Error('No debe lanzarse otro proceso');
        if (index === 2) expect(args.at(-1)).toContain('enabled=false');
        return work(
          pipe,
          decodeFrames(
            (async function* () {
              yield Buffer.from('');
            })(),
          ),
        );
      },
    };
    const result = await runAdvisor(req, new AbortController().signal, services);
    expect(result.data).toMatchObject({ ok: false, code: 'E-CONFIG' });
    expect(index).toBe(2);
    for (const pipe of pipes) expect(JSON.stringify(pipe.sent)).not.toContain(req.data.prompt);
  });
  it('[RF-NEXUS-020] contrato estricto sin directorio de proyecto, sesión personal ni binario en el DTO de consulta', () => {
    expect(AdvisorFrameSchema.safeParse(req).success).toBe(true);
    for (const extra of [
      { exe: 'cli.exe' },
      { projectId: '..' },
      { provider: 'otra' },
      { sessionId: 's' },
      { prompt: ' ' },
      { prompt: 'a'.repeat(32_001) },
    ])
      expect(AdvisorAskSchema.safeParse({ ...req.data, ...extra }).success).toBe(false);
    expect(
      AdvisorResultSchema.safeParse({
        v: 1,
        type: 'ask',
        data: { ok: true, text: 'x', usage: { measurement: 'medido', inputTokens: null, outputTokens: 0 } },
      }).success,
    ).toBe(false);
  });
  it('[RF-NEXUS-004] el acceso oficial solo afecta al proceso de login de ese perfil', () => {
    expect(loginArguments('codex')).toContain('cli_auth_credentials_store="file"');
    expect(loginArguments('claude-code').slice(-2)).toEqual(['auth', 'login']);
    for (const args of [loginArguments('codex'), loginArguments('claude-code')])
      expect(args.join(' ')).not.toMatch(/api-key|access-token|--console|--email|--sso/);
    expect(paths(profile.root, 'codex', projectId).home).not.toBe(
      paths(profile.root, 'claude-code', projectId).home,
    );
    expect(paths(profile.root, 'codex', projectId).home).not.toBe(
      paths(profile.root, 'codex', projectId.slice(0, -1) + '2').home,
    );
  });
  it.each(['revocación', 'perfil alterado', 'cancelación', 'revocación al abrir el hilo', 'vigente'])(
    '[RF-NEXUS-020] vuelve a validar tras la lectura de cuota ante %s',
    async (scenario) => {
      const controller = new AbortController();
      const pipes: Transcript[] = [];
      let reads = 0;
      const services: AdvisorServices = {
        login: vi.fn(),
        profile: async () => ({
          ...profile,
          beforeSpawn: async () => {
            if (scenario === 'perfil alterado') throw new Failure('E-CONFIG');
            if (scenario === 'cancelación') controller.abort();
          },
        }),
        capture: async () => 'codex-cli 0.174.0',
        evidence: async () => {
          reads++;
          if (reads === 2 && scenario === 'revocación') return 'unsigned';
          if (reads === 3 && scenario === 'revocación al abrir el hilo') return 'unsigned';
          return 'verified';
        },
        withCli: async (_, _args, _signal, work) => {
          const pipe = codexTranscript([output, tokenEvent, completion]);
          pipes.push(pipe);
          return work(
            pipe,
            decodeFrames(
              (async function* () {
                yield Buffer.from('');
              })(),
            ),
          );
        },
      };
      const result = await runAdvisor(req, controller.signal, services);
      const sent = JSON.stringify(pipes.map((pipe) => pipe.sent));
      expect(reads).toBe(scenario === 'vigente' || scenario === 'revocación al abrir el hilo' ? 3 : 2);
      if (scenario === 'vigente') {
        expect(result.data).toMatchObject({ ok: true });
        expect(sent).toContain(req.data.prompt);
      } else if (scenario === 'revocación al abrir el hilo') {
        expect(result.data).toMatchObject({ ok: false, code: 'E-CONFIG' });
        expect(sent).toContain('thread/start');
        expect(sent).not.toMatch(/turn\/start|Pregunta filtrada/);
      } else {
        expect(result.data).toMatchObject({
          ok: false,
          code: scenario === 'cancelación' ? 'E-CANCELLED' : 'E-CONFIG',
        });
        expect(sent).not.toMatch(/thread\/start|turn\/start|Pregunta filtrada/);
      }
    },
  );
  it('[RF-NEXUS-020] si falta el acta, no se inicia el protocolo ni se entrega el prompt', async () => {
    const services: AdvisorServices = {
      login: async () => {
        throw Error('Acceso inesperado');
      },
      profile: async () => profile,
      capture: async () => 'codex-cli 0.174.0',
      evidence: async () => 'missing',
      withCli: async () => {
        throw Error('prohibido');
      },
    };
    const result = await runAdvisor(req, new AbortController().signal, services);
    expect(result.data).toMatchObject({ ok: false, code: 'E-CONFIG' });
  });
  it('[RF-NEXUS-020] un acta válida no basta tras fallar la configuración efectiva', async () => {
    const denied = async () => {
      throw new Failure('E-CONFIG');
    };
    const result = await runAdvisor(
      { ...req, type: 'status', data: { projectId, provider: 'codex' } },
      new AbortController().signal,
      {
        profile: async () => profile,
        login: denied,
        capture: async () => 'codex-cli 0.174.0',
        evidence: async () => 'verified',
        withCli: denied,
      },
    );
    expect(result.data).toMatchObject({ isolation: 'desconocido', available: false });
    expect(result.data).not.toHaveProperty('audit');
    expect(AdvisorStatusSchema.safeParse(result.data).success).toBe(true);
  });
  it('[RF-NEXUS-020] [RN-033] una autorización requiere evidencia vigente y cuota compatible', () => {
    const audit = { revision, result: 'verified' };
    const quota = {
      checkedAt: 1,
      credits: 'none',
      limited: false,
      includedPlan: true,
      windows: [{ usedPercent: 1, durationMins: 300, resetsAt: 1000 }],
    };
    const available = {
      provider: 'codex',
      installed: true,
      version: '0.174.0',
      authentication: 'correcta',
      isolation: 'verificado',
      available: true,
      detail: '',
      audit,
      quota,
    };
    const valid = (patch: object) => AdvisorStatusSchema.safeParse({ ...available, ...patch }).success;
    expect(valid({})).toBe(true);
    for (const change of [
      { audit: undefined },
      { audit: { ...audit, revision: 'advisor-text-5' } },
      { quota: undefined },
      { quota: { ...quota, credits: 'available' } },
      { quota: { ...quota, limited: true } },
      { quota: { ...quota, windows: [] } },
    ])
      expect(valid(change)).toBe(false);
    const failed = {
      available: false,
      isolation: 'pendiente',
      audit: { revision, result: 'case', failed: 'PoC-11' },
    };
    expect(valid(failed)).toBe(false);
    expect(valid({ ...failed, provider: 'claude-code' })).toBe(true);
  });
  it('[RF-NEXUS-020] se verifica proveedor, vigencia y los 14 casos con evidencia única', () => {
    const data = report.parse({
      kind: 'suite_aislamiento',
      result: 'superada',
      adapter_version: revision,
      provider: 'codex',
      version: '0.174.0',
      binary_sha256: 'f'.repeat(64),
      finished_at: '2026-05-10T08:00:00Z',
      scope: 'texto_sin_herramientas',
      cases: cases('codex').map((id, i) => ({
        id,
        result: 'superada',
        sha256: i.toString(16).padStart(64, '0'),
      })),
    });
    const now = Date.parse('2026-06-01T00:00:00Z');
    expect(validRecord(data, 'codex', '0.174.0', now)).toBe(true);
    expect(validRecord(data, 'codex', '0.174.0', 0)).toBe(false);
    expect(validRecord(data, 'claude-code', '0.174.0', now)).toBe(false);
    expect(validRecord(data, 'codex', '0.174.1', now)).toBe(false);
    expect(validRecord({ ...data, cases: data.cases.slice(1) }, 'codex', '0.174.0', now)).toBe(false);
    expect(cases('claude-code')).toContain('DP-02');
  });
  it('[RF-NEXUS-010] JSONL soporta UTF-8 fragmentado y limita el tamaño', async () => {
    const chunk = Buffer.from('aé\nb\n');
    async function* pieces() {
      yield chunk.subarray(0, 2);
      yield chunk.subarray(2);
    }
    const items: string[] = [];
    for await (const item of decodeFrames(pieces())) items.push(item);
    expect(items).toEqual(['aé', 'b']);
    async function* large() {
      yield Buffer.alloc(524_289);
    }
    await expect(decodeFrames(large()).next()).rejects.toMatchObject({ code: 'E-PROVIDER' });
  });
  it('[RF-NEXUS-010] Codex usa el último total del hilo efímero e ignora cancelaciones tardías', async () => {
    const pipe = codexTranscript([tokenEvent, tokenEvent, output, completion]);
    await expect(query(pipe)).resolves.toEqual({
      ok: true,
      text: 'respuesta',
      usage: { measurement: 'medido', inputTokens: 22, outputTokens: 8 },
    });
    const sent = pipe.sent.length;
    await pipe.interrupt?.();
    expect(pipe.sent).toHaveLength(sent);
  });
  it('[RF-NEXUS-010] [RF-CORTEX-011] distingue la lectura, escritura y el razonamiento del último total', async () => {
    const total = {
      inputTokens: 22,
      outputTokens: 8,
      cachedInputTokens: 4,
      cacheWriteInputTokens: 0,
      reasoningOutputTokens: 3,
    };
    const update = { ...tokenEvent, params: { ...tokenEvent.params, tokenUsage: { total } } };
    const reply = await query(codexTranscript([tokenEvent, update, output, completion]));
    expect(reply).toEqual({
      ok: true,
      text: 'respuesta',
      usage: {
        measurement: 'medido',
        inputTokens: 22,
        outputTokens: 8,
        breakdown: {
          cacheReadTokens: 4,
          cacheWriteTokens: 0,
          reasoningTokens: 3,
        },
      },
    });
    expect(AdvisorResultSchema.safeParse({ v: 1, type: 'ask', data: reply }).success).toBe(true);
  });
  it('[RF-CORTEX-011] rechaza en el canal de agentes las categorías imposibles o sin medición', () => {
    const breakdown = { cacheReadTokens: 3, cacheWriteTokens: 1, reasoningTokens: 2 };
    const measured = { measurement: 'medido', inputTokens: 4, outputTokens: 2, breakdown };
    for (const usage of [
      { ...measured, inputTokens: 3 },
      { ...measured, outputTokens: 1 },
      { ...measured, breakdown: { ...breakdown, cacheReadTokens: -1 } },
      { ...measured, breakdown: { ...breakdown, text: 'dato ajeno' } },
      { measurement: 'no_disponible', inputTokens: null, outputTokens: null, breakdown },
    ])
      expect(
        AdvisorResultSchema.safeParse({ v: 1, type: 'ask', data: { ok: true, text: 'x', usage } }).success,
      ).toBe(false);
  });
  it('[RF-NEXUS-020] rechaza permisos inesperados, respuestas huérfanas y herramientas', async () => {
    const c = protocolConfig();
    c.config.features['shell_tool'] = true;
    await expect(query(codexTranscript([], c))).rejects.toMatchObject({ code: 'E-CONFIG' });
    await expect(query(codexTranscript([{ id: 6, result: {} }]))).rejects.toMatchObject({
      code: 'E-PROVIDER',
    });
    const pipe = codexTranscript([{ id: 8, method: 'item/commandExecution/requestApproval', params: {} }]);
    await expect(query(pipe)).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(pipe.sent.at(-1)).toMatchObject({ id: 8, error: { code: -32601 } });
    expect(isolateSkills(['externa']).at(-1)).toContain('enabled=false');
  });
  it('[RF-NEXUS-004] Claude rechaza otro perfil, incluido con autenticación válida', () => {
    const data = JSON.stringify({
      loggedIn: true,
      apiProvider: 'firstParty',
      authMethod: 'claude.ai',
      configDirectory: 'otra',
      analyticsDisabled: true,
    });
    expect(() => claudeAuthenticated(data, profile.config)).toThrow(Failure);
  });
  it('[RF-NEXUS-010] Claude incluye cachés una vez. El texto viaja por stdin y nunca en los argumentos', async () => {
    const pipe = new Transcript([...preflight, init, final]);
    await checkClaude(pipe, '2.1.358');
    await expect(askClaude(pipe, 'hola')).resolves.toEqual({
      ok: true,
      text: 'respuesta',
      usage: {
        measurement: 'medido',
        inputTokens: 15,
        outputTokens: 7,
        breakdown: { cacheReadTokens: 4, cacheWriteTokens: 1, reasoningTokens: null },
      },
    });
    expect(pipe.sent.at(-1)).toMatchObject({ type: 'user', message: { role: 'user', content: 'hola' } });
    expect(claudeArgs[claudeArgs.indexOf('--tools') + 1]).toBe('');
    expect(claudeArgs).not.toContain('hola');
    const sent = pipe.sent.length;
    await pipe.interrupt?.();
    expect(pipe.sent).toHaveLength(sent);
  });
  it('[RF-CORTEX-011] Claude conserva un cero de escritura aunque falte la lectura', async () => {
    const usage = {
      input_tokens: 10,
      output_tokens: 7,
      cache_read_input_tokens: null,
      cache_creation_input_tokens: 0,
    };
    const pipe = new Transcript([init, { ...final, usage }]);
    await expect(askClaude(pipe, 'hola')).resolves.toMatchObject({
      ok: true,
      usage: {
        measurement: 'medido',
        inputTokens: 10,
        outputTokens: 7,
        breakdown: { cacheReadTokens: null, cacheWriteTokens: 0, reasoningTokens: null },
      },
    });
  });
  it('[RF-NEXUS-020] no acepta configuración, herramientas ni respuestas de otra sesión', async () => {
    await expect(checkClaude(new Transcript(preflight), 'otra')).rejects.toMatchObject({ code: 'E-CONFIG' });
    await expect(askClaude(new Transcript([{ ...init, tools: ['Read'] }, final]), 'x')).rejects.toMatchObject(
      { code: 'E-CONFIG' },
    );
    await expect(
      askClaude(new Transcript([init, { ...final, session_id: 'otra' }]), 'x'),
    ).rejects.toMatchObject({ code: 'E-CONFIG' });
  });
  it('[RF-NEXUS-020] la cancelación anticipada no inicia el proveedor', async () => {
    const c = new AbortController();
    c.abort();
    expect((await runAdvisor(req, c.signal)).data).toMatchObject({ ok: false, code: 'E-CANCELLED' });
  });
});
