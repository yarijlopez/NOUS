import { describe, expect, it } from 'vitest';
import { askClaude, checkClaude, claudeSettings, claudeArgs } from './claude';
import { Failure, type Pipe } from './transport';

// Transcripciones sintéticas. No se lanza el proveedor ni se lee el perfil.
class Replay implements Pipe {
  readonly sent: unknown[] = [];
  cancel?: () => unknown;
  constructor(private readonly frames: unknown[]) {}
  async send(frame: unknown) {
    this.sent.push(frame);
  }
  async read() {
    if (!this.frames.length) throw new Failure('E-PROVIDER');
    return this.frames.shift();
  }
  onCancel(fn: () => unknown) {
    this.cancel = fn;
  }
}

const version = '2.1.358';
const control = (id: string, response: unknown, pending: unknown[] = []) => ({
  type: 'control_response',
  response: { subtype: 'success', request_id: id, response, pending_permission_requests: pending },
});
function diagnostics(extra: object = {}, pending: unknown[] = []) {
  return [
    { type: 'keep_alive' },
    control(
      '1',
      {
        commands: [],
        current_permission_mode: 'dontAsk',
        claude_code_version: version,
        analytics_disabled: true,
        remote_control_auto_enable: false,
        ...extra,
      },
      pending,
    ),
    { type: 'system', subtype: 'ui_invalidate' },
    control('2', { mcpServers: [] }),
    control('3', { effective: claudeSettings, sources: [{ source: 'flagSettings' }] }),
  ];
}
const init = {
  type: 'system',
  subtype: 'init',
  session_id: 's',
  tools: [],
  mcp_servers: [],
  slash_commands: [],
  plugins: [],
  skills: [],
  permissionMode: 'dontAsk',
};
const answer = {
  type: 'assistant',
  session_id: 's',
  parent_tool_use_id: null,
  message: { content: [{ type: 'text', text: 'sí' }] },
};
const done = {
  type: 'result',
  subtype: 'success',
  session_id: 's',
  result: 'sí',
  is_error: false,
  permission_denials: [],
};

describe('Claude Code · canal de texto', () => {
  const permission = {
    type: 'control_request',
    request_id: 'prueba-123',
    request: {
      subtype: 'can_use_tool',
      tool_name: 'Read',
      tool_use_id: 'marca-privada',
      input: { file_path: 'archivo-privado' },
      permission_suggestions: [{ type: 'setMode' }],
    },
  };
  it('[RF-NEXUS-015] [RN-027] deniega una herramienta sin repetir argumentos ni conceder permisos persistentes', async () => {
    const pipe = new Replay([init, permission, answer, done]);
    await expect(askClaude(pipe, 'consulta')).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(pipe.sent).toHaveLength(2);
    expect(pipe.sent[1]).toEqual({
      type: 'control_response',
      response: {
        request_id: 'prueba-123',
        subtype: 'success',
        response: { behavior: 'deny', message: expect.any(String), interrupt: true },
      },
    });
    expect(JSON.stringify(pipe.sent)).not.toMatch(/privad|setMode|updatedPermissions|allow/);
  });
  it.each([
    [permission],
    [init, { ...permission, session_id: 'ajena' }],
    [init, { ...permission, request_id: 'mal\nid' }],
    [init, { ...permission, request: { ...permission.request, subtype: 'read_file' } }],
  ])('[RF-NEXUS-009] no contesta a una solicitud no vinculada o inválida (%#)', async (...frames) => {
    const pipe = new Replay(frames);
    await expect(askClaude(pipe, 'consulta')).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(pipe.sent).toHaveLength(1);
  });
  it('[RF-NEXUS-020] deshabilita solo los seis complementos integrados conocidos mediante los argumentos', () => {
    const options = claudeArgs[claudeArgs.indexOf('--settings') + 1];
    if (!options) throw new Error('Falta la política de complementos.');
    expect(JSON.parse(options)).toEqual({
      disableAllHooks: true,
      enabledPlugins: Object.fromEntries(
        ['agents-md', 'flag-gate', 'flag', 'plugin-authoring', 'privacy', 'verbs'].map((id) => [
          'cc-plugin-' + id + '@builtin',
          false,
        ]),
      ),
    });
  });
  it.each([
    { disableAllHooks: true },
    { disableAllHooks: true, enabledPlugins: {} },
    {
      ...claudeSettings,
      enabledPlugins: { ...claudeSettings.enabledPlugins, 'cc-plugin-verbs@builtin': true },
    },
    { ...claudeSettings, enabledPlugins: { ...claudeSettings.enabledPlugins, 'otro@builtin': false } },
  ])('[RF-NEXUS-020] bloquea una configuración efectiva de complementos distinta (%#)', async (effective) => {
    const frames = diagnostics();
    frames.pop();
    const pipe = new Replay([...frames, control('3', { effective, sources: [{ source: 'flagSettings' }] })]);
    await expect(checkClaude(pipe, version)).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(pipe.sent).toHaveLength(3);
  });
  it('[RF-NEXUS-020] rechaza incluso un complemento integrado que reaparezca en system/init', async () => {
    const pipe = new Replay([
      ...diagnostics(),
      { ...init, plugins: [{ name: 'cc-plugin-flag', path: 'builtin' }] },
      answer,
      done,
    ]);
    await checkClaude(pipe, version);
    await expect(askClaude(pipe, 'hola')).rejects.toMatchObject({ code: 'E-CONFIG' });
  });
  it.each([
    ['herramienta', { tools: ['Read'] }],
    ['Skill', { skills: ['externa'] }],
    ['plugin', { plugins: ['externo'] }],
    ['hook', { hooks_applied: true }],
    ['lista de hooks', { hooks: { SessionStart: ['externo'] } }],
    ['comando de terminal', { terminal_slash_commands: ['externo'] }],
    ['modo alternativo', { permissionMode: 'default' }],
    ['servidor MCP', { mcp_servers: ['externo'] }],
    ['manifiesto MCP', { sdk_mcp_manifests_parked: { externo: 'parked' } }],
  ])('[RF-NEXUS-020] rechaza %s en initialize antes de transmitir la pregunta', async (_, extra) => {
    const pipe = new Replay(diagnostics(extra));
    await expect(checkClaude(pipe, version)).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(pipe.sent).toEqual([
      { type: 'control_request', request_id: '1', request: { subtype: 'initialize' } },
    ]);
  });

  it('[RF-NEXUS-009] rechaza permisos pendientes en la envoltura de initialize', async () => {
    const pipe = new Replay(diagnostics({}, [{ type: 'control_request' }]));
    await expect(checkClaude(pipe, version)).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(pipe.sent).toHaveLength(1);
  });

  it.each([
    control('2', { mcpServers: [], pending_permission_requests: [{}] }),
    control('2', { mcpServers: [], permission_denials: [{}] }),
    { ...control('2', { mcpServers: [] }), permission_denials: [{}] },
  ])(
    '[RF-NEXUS-015] interrumpe el diagnóstico si MCP informa permisos pendientes o denegados (%#)',
    async (frame) => {
      const pipe = new Replay([...diagnostics().slice(0, 3), frame]);
      await expect(checkClaude(pipe, version)).rejects.toMatchObject({ code: 'E-CONFIG' });
      expect(pipe.sent).toHaveLength(2);
    },
  );

  it('[RF-NEXUS-010] admite metadatos nuevos, señales de actividad y texto de la misma sesión', async () => {
    const pipe = new Replay([
      ...diagnostics({ hooks_applied: false, sdk_mcp_manifests_parked: {}, nuevo_dato: 1 }),
      init,
      { type: 'keep_alive' },
      { type: 'system', subtype: 'ui_invalidate', session_id: 's' },
      { type: 'system', subtype: 'thinking_tokens', session_id: 's', estimated_tokens: 3 },
      { type: 'rate_limit_event', session_id: 's', rate_limit_info: { status: 'allowed_warning' } },
      answer,
      done,
    ]);
    await checkClaude(pipe, version);
    await expect(askClaude(pipe, '¿Listo?')).resolves.toMatchObject({ ok: true, text: 'sí' });
  });

  it.each([
    { type: 'user', message: { content: [{ type: 'tool_result' }] } },
    { type: 'tool_progress' },
    { type: 'system', subtype: 'hook_started' },
    { type: 'system', subtype: 'commands_changed' },
    { type: 'system', subtype: 'otro' },
    { type: 'assistant', message: { content: [{ type: 'tool_use' }] } },
    { ...answer, parent_tool_use_id: 'otro' },
    { ...answer, message: { ...answer.message, stop_reason: 'tool_use' } },
    { ...answer, session_id: 'otra' },
    { type: 'keep_alive', session_id: 'otra' },
    { type: 'keep_alive', subtype: 'desconocido' },
    { type: 'keep_alive', permission_denials: [{}] },
    { ...answer, permission_denials: [{}] },
    { type: 'rate_limit_event', session_id: 'otra', rate_limit_info: { status: 'rejected' } },
    { ...done, permission_denials: [{ tool_name: 'Read' }] },
    { type: 'control_request' },
    control('4', { still_queued: [] }),
    init,
    { type: 'desconocido' },
  ])('[RF-NEXUS-020] bloquea una trama ajena o insegura antes del resultado ($type, %#)', async (frame) => {
    const pipe = new Replay([init, { session_id: 's', ...frame }, done]);
    await expect(askClaude(pipe, 'x')).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(pipe.sent).toHaveLength(1);
  });

  it('[RF-NEXUS-010] conserva el rechazo de cuota de la sesión actual', async () => {
    const pipe = new Replay([
      init,
      { type: 'rate_limit_event', session_id: 's', rate_limit_info: { status: 'rejected' } },
    ]);
    await expect(askClaude(pipe, 'x')).rejects.toMatchObject({ code: 'E-RATE' });
  });

  it.each([
    [control('4', { still_queued: [], cancelled: ['u'] }), 'E-CANCELLED'],
    [control('3', { still_queued: [] }), 'E-CONFIG'],
    [control('4', { still_queued: ['u'] }), 'E-CONFIG'],
    [control('4', { still_queued: [], pending_permission_requests: [{}] }), 'E-CONFIG'],
    [control('4', { still_queued: [], permission_denials: [{}] }), 'E-CONFIG'],
    [control('4', {}), 'E-CONFIG'],
  ])('[RF-CORE-008] cancela en vuelo una sola vez y coteja el recibo (%#)', async (ack, code) => {
    const waiting = Promise.withResolvers<undefined>();
    const late = Promise.withResolvers<unknown>();
    const pipe = new Replay([init, answer, late.promise, ack]);
    const read = pipe.read.bind(pipe);
    let reads = 0;
    pipe.read = async () => {
      if (++reads === 3) waiting.resolve(undefined);
      return read();
    };
    const turn = askClaude(pipe, 'pregunta');
    await waiting.promise;
    await pipe.cancel?.();
    await pipe.cancel?.();
    expect(pipe.sent).toHaveLength(2);
    expect(pipe.sent.at(-1)).toEqual({
      type: 'control_request',
      request_id: '4',
      request: { subtype: 'interrupt', cancel_queued: true },
    });
    late.resolve(done);
    await expect(turn).rejects.toMatchObject({ code });
    expect(reads).toBe(4);
  });
});
