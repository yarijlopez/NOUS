import { describe, expect, it } from 'vitest';
import { codexArgs, CodexProtocol } from './codex';
import { parseCodexQuota } from './codex-quota';
import type { Profile } from './profile';
import { Failure, type Pipe } from './transport';

const checkedAt = 1730947199000;
const primary = { usedPercent: 0, windowDurationMins: 300, resetsAt: 1730947200 };
const secondary = { usedPercent: 73.5, windowDurationMins: 10080, resetsAt: null };
const none = { hasCredits: false, unlimited: false, balance: null };
const snapshot = { limitId: 'codex', primary, secondary, credits: none };
const legacy = (patch: object = {}) => ({ rateLimits: { ...snapshot, ...patch } });

describe('Cuota de Codex sin estimaciones locales', () => {
  it('[RF-CORTEX-015] selecciona solo Codex, conserva el cero y convierte a milisegundos una sola vez', () => {
    const other = {
      ...snapshot,
      limitId: 'codex_other',
      primary: { usedPercent: 100 },
      rateLimitReachedType: 'rate_limit_reached',
    };
    const value = parseCodexQuota(
      {
        rateLimits: other,
        rateLimitsByLimitId: { codex_other: other, codex: snapshot },
        rateLimitResetCredits: { availableCount: 4 },
      },
      checkedAt,
    );
    expect(value).toEqual({
      checkedAt,
      credits: 'none',
      limited: false,
      windows: [
        { usedPercent: 0, durationMins: 300, resetsAt: 1730947200000 },
        { usedPercent: 73.5, durationMins: 10080, resetsAt: null },
      ],
    });
  });
  it.each([
    null,
    [],
    {},
    { rateLimits: null },
    { rateLimits: { primary: { usedPercent: null } } },
    legacy({ limitId: 'otro' }),
    legacy({ normalModelSlug: 'otro' }),
    { ...legacy(), rateLimitsByLimitId: {} },
    { ...legacy(), rateLimitsByLimitId: { codex: null } },
    { ...legacy(), rateLimitsByLimitId: { codex: { ...snapshot, limitId: 'otro' } } },
    { ...legacy(), rateLimitsByLimitId: { otro: snapshot } },
    { ...legacy(), rateLimitsByLimitId: [] },
  ])('[RF-CORTEX-015] no confunde formatos incompletos o ajenos con cuota %#', (raw) => {
    expect(parseCodexQuota(raw, checkedAt)).toBeUndefined();
  });
  it('[RF-CORTEX-015] el formato antiguo no convierte campos ausentes en ceros', () => {
    const value = parseCodexQuota(
      {
        rateLimitsByLimitId: null,
        rateLimits: { primary: { usedPercent: 2, resetsAt: 1730947200000, windowDurationMins: -10 } },
      },
      checkedAt,
    );
    expect(value).toEqual({
      checkedAt,
      credits: 'unknown',
      limited: false,
      windows: [{ usedPercent: 2, resetsAt: null, durationMins: null }],
    });
  });
  it.each([
    { primary: { usedPercent: 100 } },
    { secondary: { usedPercent: 101 } },
    { spendControlReached: true },
    { individualLimit: { remainingPercent: 0 } },
    { rateLimitReachedType: 'workspace_member_credits_depleted' },
    { rateLimitReachedType: 'rate_limit_reached', primary: {}, secondary: null },
    { primary: { usedPercent: '0' }, secondary: { usedPercent: 100 } },
  ])('[RF-CORTEX-015] no oculta el agotamiento con créditos o ventanas incompletas %#', (patch) => {
    expect(
      parseCodexQuota(legacy({ ...patch, credits: { hasCredits: true, unlimited: false } }), checkedAt),
    ).toMatchObject({ limited: true });
  });
  it.each([
    [undefined, 'unknown'],
    [null, 'unknown'],
    [{ hasCredits: false }, 'unknown'],
    [{ hasCredits: false, unlimited: true }, 'unknown'],
    [{ hasCredits: 1, unlimited: false }, 'unknown'],
    [{ hasCredits: true, unlimited: false, balance: 'saldo-privado' }, 'available'],
    [none, 'none'],
  ] as const)(
    '[RF-CORTEX-015] solo transfiere un indicador explícito de créditos %#',
    (credits, expected) => {
      const value = parseCodexQuota(legacy({ credits, limitName: 'nombre-privado' }), checkedAt);
      expect(value?.credits).toBe(expected);
      expect(JSON.stringify(value)).not.toMatch(/privado|balance|limitName/);
    },
  );
  it.each(['free', 'go', 'plus', 'pro', 'prolite', 'promax', 'self_serve_business_prolite'])(
    '[RF-CORTEX-015] reconoce la asignación incluida del plan %s',
    (planType) => {
      expect(parseCodexQuota(legacy({ planType }), checkedAt)?.includedPlan).toBe(true);
    },
  );
  it.each([
    'enterprise',
    'business',
    'team',
    'self_serve_business_standard',
    'unknown',
    'pro_adicional',
    null,
    42,
  ])('[RF-CORTEX-015] omite asignación sin evidencia suficiente %#', (planType) => {
    const quota = parseCodexQuota(
      legacy({ planType, credits: { hasCredits: true, unlimited: false } }),
      checkedAt,
    );
    expect(quota).not.toHaveProperty('includedPlan');
    expect(quota?.windows).toHaveLength(2);
    expect(quota?.credits).toBe('available');
  });
  it('[RF-CORTEX-015] una clasificación incompatible o una ventana ilegible no confirma cuota incluida', () => {
    expect(parseCodexQuota(legacy({ planType: 'pro' }), checkedAt, 'plus')).not.toHaveProperty(
      'includedPlan',
    );
    expect(parseCodexQuota(legacy({ planType: 'pro', primary: {} }), checkedAt)).not.toHaveProperty(
      'includedPlan',
    );
    for (const planType of ['self_serve_business_usage_based', 'enterprise_cbp_usage_based'])
      expect(parseCodexQuota(legacy({ planType }), checkedAt)?.includedPlan).toBe(false);
  });
  it.each([
    { spendControlReached: 'true' },
    { rateLimitReachedType: {} },
    { rateLimitReachedType: ' ' },
    { individualLimit: { remainingPercent: '0' } },
  ])('[RF-CORTEX-015] un indicador de gasto ilegible no confirma cuota incluida %#', (patch) => {
    const quota = parseCodexQuota(legacy({ ...patch, planType: 'plus' }), checkedAt);
    expect(quota?.windows).toHaveLength(2);
    expect(quota).not.toHaveProperty('includedPlan');
  });
});

const profile: Profile = {
  provider: 'codex',
  config: 'C:\\prueba\\config',
  root: 'C:\\prueba',
  cwd: 'C:\\prueba\\w',
  exe: 'C:\\simulado.exe',
  env: {},
};
function fixture(events: unknown[], account: unknown = { type: 'chatgpt', planType: 'plus' }) {
  const features = Object.fromEntries(
    codexArgs
      .filter((s) => s.startsWith('features.'))
      .map((s) => {
        const [key, value] = s.slice('features.'.length).split('=');
        return [key, value === 'true'];
      }),
  );
  const frames: unknown[] = [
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
    { id: 3, result: { account } },
    ...events,
  ];
  const sent: unknown[] = [];
  const pipe: Pipe = {
    async read() {
      if (!frames.length) throw new Failure('E-PROVIDER');
      return frames.shift();
    },
    async send(data) {
      sent.push(data);
    },
    onCancel() {
      throw Error('No se inicia un turno.');
    },
  };
  const read = async () => (await CodexProtocol.connect(pipe, profile)).readQuota();
  return { read, sent };
}
const quotaResponse = { id: 4, result: legacy() };
describe('Consulta de cuota en el canal autenticado', () => {
  it('[RF-NEXUS-004] usa solo la operación de lectura y la cuenta de ChatGPT verificada', async () => {
    const { read, sent } = fixture(
      [{ method: 'account/rateLimits/updated', params: { rateLimits: { limitId: 'otro' } } }, quotaResponse],
      { type: 'chatgpt', planType: 'plus', email: 'persona-privada', workspaceName: 'equipo-privado' },
    );
    const quota = await read();
    expect(quota).toMatchObject({ checkedAt: expect.any(Number), includedPlan: true, credits: 'none' });
    expect(sent.slice(4)).toEqual([
      { id: 4, method: 'account/rateLimits/read', params: { excludeResetCreditDetails: true } },
    ]);
    expect(JSON.stringify({ quota, sent })).not.toMatch(
      /privad|thread\/start|turn\/start|consume|email|workspaceName/,
    );
  });
  it('[RF-NEXUS-004] evita la lectura si no hay sesión y rechaza una clave API', async () => {
    const anonymous = fixture([], null);
    expect(await anonymous.read()).toBeUndefined();
    expect(anonymous.sent).toHaveLength(4);
    const api = fixture([], { type: 'apiKey' });
    await expect(api.read()).rejects.toMatchObject({ code: 'E-CONFIG' });
    expect(api.sent).toHaveLength(4);
  });
  it('[RF-CORTEX-015] ignora una clasificación anterior tras cambio de plan', async () => {
    const f = fixture([
      { method: 'account/updated', params: { authMode: 'chatgpt', planType: 'enterprise' } },
      quotaResponse,
    ]);
    expect(await f.read()).not.toHaveProperty('includedPlan');
  });
  it.each([
    'HTTP 402 Payment Required',
    'HTTP 429 deactivated_workspace',
    'HTTP 402 Payment Required workspace is not deactivated',
  ])('[RF-NEXUS-010] un rechazo ambiguo no solicita renovar el acceso %#', async (message) => {
    expect(await fixture([{ id: 4, error: { code: -32603, message } }]).read()).toBeUndefined();
  });
  it('[RF-NEXUS-010] una lectura RPC no admitida deja la cuota desconocida', async () => {
    expect(
      await fixture([{ id: 4, error: { code: -32601, message: 'dato-privado' } }]).read(),
    ).toBeUndefined();
  });
  it.each([
    { id: 9, result: legacy() },
    { id: 9, error: { code: -32601 } },
    { id: 4 },
    { ...quotaResponse, error: { code: -32601 } },
  ])('[RF-NEXUS-010] un mensaje sin correlación válida interrumpe el canal %#', async (event) => {
    await expect(fixture([event]).read()).rejects.toMatchObject({ code: 'E-PROVIDER' });
  });
  it.each([
    { method: 'configWarning' },
    { method: 'account/updated', params: { authMode: 'apikey' } },
    { method: 'item/commandExecution/requestApproval', id: 51 },
  ] as const)('[RF-NEXUS-020] una operación ajena a la cuota sigue bloqueada %#', async (event) => {
    const f = fixture([event, quotaResponse]);
    await expect(f.read()).rejects.toMatchObject({ code: 'E-CONFIG' });
    if ('id' in event) expect(f.sent.at(-1)).toMatchObject({ id: 51, error: { code: -32601 } });
  });
});
