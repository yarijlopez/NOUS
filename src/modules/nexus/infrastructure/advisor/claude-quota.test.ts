import { describe, expect, it } from 'vitest';
import { parseClaudeQuota } from './claude-quota';
import { claudeQuota, claudeSettings } from './claude';
import { usageBlock } from './included-usage';
import { type Pipe } from './transport';
import { runAdvisor, type AdvisorServices } from './runtime';
import type { AdvisorFrame } from '../../../../shared/contracts/advisor/v1';

const now = Date.UTC(2026, 0, 1);
const reset = '2026-01-03T10:00:00.000+00:00';
const weekly = { utilization: 55, utilization_precise: 54.8, resets_at: reset };
const limits = {
  five_hour: { utilization: 0, resets_at: null },
  seven_day: weekly,
  extra_usage: { is_enabled: false, utilization: null },
};
function usage(extra: object = {}) {
  return { subscription_type: 'pro', rate_limits_available: true, rate_limits: { ...limits, ...extra } };
}
const ctl = (id: string, data: unknown) => ({
  type: 'control_response',
  response: { subtype: 'success', request_id: id, response: data },
});
function replay(...records: unknown[]) {
  const sent: unknown[] = [];
  const pipe: Pipe = {
    async send(value) {
      sent.push(value);
    },
    async read() {
      if (!records.length) throw Error('Fin de la transcripción.');
      return records.shift();
    },
    onCancel() {},
  };
  return { pipe, sent };
}

describe('[RF-CORTEX-015] cuota de Claude sin transcripciones ni datos personales', () => {
  it('conserva ventanas y renovaciones sin importar datos de cuenta ni historial', async () => {
    const data = {
      ...usage({ model_scoped: [{ ...weekly, display_name: 'Opus marcador-confidencial' }] }),
      session: { total_cost_usd: 123 },
      behaviors: { value: 'marcador-confidencial' },
    };
    const { pipe, sent } = replay({ type: 'keep_alive' }, ctl('quota', data));
    const val = await claudeQuota(pipe);
    expect(sent).toEqual([
      {
        type: 'control_request',
        request_id: 'quota',
        request: { subtype: 'get_usage', skip_behaviors: true },
      },
    ]);
    expect(val?.windows).toEqual([
      { durationMins: 300, usedPercent: 0, resetsAt: null },
      { durationMins: 10080, usedPercent: 54.8, resetsAt: Date.parse(reset) },
      { durationMins: 10080, usedPercent: 54.8, resetsAt: Date.parse(reset), scope: 'opus' },
    ]);
    expect(JSON.stringify(val)).not.toMatch(/marcador|123\\.0|cost_usd|behaviors|session|subscription_type/);
  });
  it('distingue una señal no admitida de una solicitud de permisos, y de una respuesta ajena', async () => {
    const error = { type: 'control_response', response: { request_id: 'quota', subtype: 'error' } };
    expect(await claudeQuota(replay(error).pipe)).toBeUndefined();
    for (const data of [
      ctl('otro', usage()),
      ctl('quota', { ...usage(), pending_permission_requests: [{}] }),
      ctl('quota', { ...usage(), permission_denials: [{}] }),
      { ...error, response: { ...error.response, response: { pending_permission_requests: [{}] } } },
      { ...error, response: { ...error.response, permission_denials: [{}] } },
      { type: 'control_request', request: { subtype: 'can_use_tool' } },
      { ...error, response: { ...error.response, pending_permission_requests: [{}] } },
    ])
      await expect(claudeQuota(replay(data).pipe)).rejects.toMatchObject({ code: 'E-CONFIG' });
  });
  it('una ventana que figura agotada prevalece sobre el porcentaje decimal', () => {
    const quota = parseClaudeQuota(
      usage({ seven_day_sonnet: { ...weekly, utilization: 100, utilization_precise: 99.8 } }),
      now,
    );
    expect(quota?.limited).toBe(true);
    expect(usageBlock(quota, now, 'claude-code')?.code).toBe('E-RATE');
  });
  it('[RN-033] bloquea uso adicional, mediciones incompletas o caducadas y planes sin confirmar', () => {
    const q = parseClaudeQuota(usage(), now);
    expect(usageBlock(q, now, 'claude-code')).toBeUndefined();
    expect(usageBlock(q, now)?.code).toBe('E-CONFIG');
    expect(usageBlock(q, now + 900000, 'claude-code')?.code).toBe('E-CONFIG');
    const extra = parseClaudeQuota(usage({ extra_usage: { is_enabled: true, utilization: 85 } }), now);
    expect(extra).toMatchObject({ extraUsedPercent: 85, credits: 'enabled' });
    for (const raw of [
      usage({ extra_usage: null }),
      usage({ extra_usage: { is_enabled: true, utilization: 0 } }),
      { ...usage(), subscription_type: 'enterprise' },
      { ...usage(), subscription_type: 'free' },
      usage({ five_hour: { utilization: 1, utilization_precise: 0, resets_at: null } }),
      usage({ seven_day: null }),
      usage({ five_hour: { utilization: 1, resets_at: null } }),
      usage({ seven_day: { ...weekly, utilization: 120 } }),
      usage({ seven_day: { ...weekly, resets_at: '2025-12-31T12:30:00Z' } }),
      { ...usage(), rate_limits: null },
      { ...usage(), rate_limits_available: false },
    ])
      expect(usageBlock(parseClaudeQuota(raw, now), now, 'claude-code')?.code).toBe('E-CONFIG');
  });
  it('[RN-033] no entrega el texto si la comprobación final detecta crédito adicional habilitado', async () => {
    const profile = {
      provider: 'claude-code' as const,
      config: 'C:\\perfil',
      root: 'C:\\lab',
      env: {},
      exe: 'C:\\cli.exe',
      cwd: 'C:\\lab\\tmp',
    };
    const request: AdvisorFrame = {
      v: 1,
      type: 'ask',
      exe: profile.exe,
      environmentRoot: profile.root,
      tempDir: profile.cwd,
      data: {
        projectId: '00000000-0000-4000-8000-000000000001',
        provider: profile.provider,
        prompt: 'pregunta-canario',
      },
    };
    const { pipe, sent } = replay(
      ctl('1', {
        commands: [],
        current_permission_mode: 'dontAsk',
        claude_code_version: '2.1.358',
        analytics_disabled: true,
        remote_control_auto_enable: false,
      }),
      ctl('2', { mcpServers: [] }),
      ctl('3', { effective: claudeSettings, sources: [{ source: 'flagSettings' }] }),
      ctl('quota', usage({ extra_usage: { is_enabled: true, utilization: 0 } })),
    );
    const services: AdvisorServices = {
      login: async () => {
        throw Error('No debe iniciar sesión');
      },
      evidence: async () => 'verified',
      profile: async () => profile,
      capture: async (_, args) =>
        args[0] === '--version'
          ? '2.1.358 (Claude Code)'
          : JSON.stringify({
              authMethod: 'claude.ai',
              apiProvider: 'firstParty',
              loggedIn: true,
              analyticsDisabled: true,
              configDirectory: profile.config,
            }),
      withCli: async (_, __, ___, work) =>
        work(
          pipe,
          (async function* () {
            yield '';
          })(),
        ),
    };
    const result = await runAdvisor(request, new AbortController().signal, services);
    expect(result).toMatchObject({
      type: 'ask',
      data: { ok: false, code: 'E-CONFIG', message: expect.stringContaining('extra') },
    });
    expect(sent).toHaveLength(4);
    expect(JSON.stringify(sent)).not.toContain('pregunta-canario');
  });
});
