import { describe, expect, it, vi } from 'vitest';
import { SecretDetector } from '../../../modules/sentinel/public';
import { runConsultation } from '../../../modules/core/public';
import { sensitivePrompt } from '../../../modules/nexus/public';
import { draftSchema } from '../../../shared/contracts/ipc/consultations';
import { previewConsultation, matchesPreview } from './consultations';

const draft = draftSchema.parse({
  projectId: '62c1ea38-6680-482d-9945-ba4c8b61c1e2',
  provider: 'codex',
  mode: 'manual',
  budgetTokens: 9000,
  question: '¿Qué ha pasado?',
  selection: '\x1b[32m' + ['password', 'señuelo_local'].join('=') + '\x1b[0m',
});
const filter = new SecretDetector();
const redact = (s: string) => filter.redact(s).text;
describe('Consulta desde terminal', () => {
  it('[RF-TERMINAL-013] [RF-TERMINAL-014] la selección confirmada no cambia al enviarla y no contiene secretos', async () => {
    const preview = previewConsultation(draft, redact);
    expect(preview.selection).toBe('password=[REDACTADO:clave_valor]');
    expect(matchesPreview(preview, redact)).toBe(true);
    expect(matchesPreview({ ...preview, selection: preview.selection + 'oculto' }, redact)).toBe(false);
    expect(redact(preview.selection + 'oculto')).toBe(preview.selection);
    const ask = vi.fn(async (_input: { prompt: string }) => ({
      ok: true as const,
      text: _input.prompt.length ? 'Propuesta' : '',
      usage: { measurement: 'medido' as const, inputTokens: 55, outputTokens: 30 },
    }));
    const r = await runConsultation({ ...preview, allowSharing: false }, { ask, redact });
    expect(r.ok).toBe(true);
    const prompt = ask.mock.calls[0]?.[0].prompt ?? '';
    expect(prompt).toContain(preview.selection);
    expect(prompt).not.toContain('señuelo_local');
    expect(sensitivePrompt(prompt, filter)).toBe(false);
  });
  it('[RF-TERMINAL-014] una selección multilínea con marcador filtrado sobrevive al JSON', () => {
    const masked = redact(['password', 'valor_de_prueba'].join('=') + '\notra línea');
    expect(masked).not.toContain('valor_de_prueba');
    expect(sensitivePrompt(JSON.stringify({ seleccion: masked }), filter)).toBe(false);
  });
  it('[RF-SENTINEL-022] la vista previa oculta valores largos hasta su delimitador', () => {
    for (const delimiter of ["'", '"', '']) {
      for (const n of [513, 600]) {
        const selection = ['password', delimiter + 'x'.repeat(n) + delimiter].join('=');
        const p = previewConsultation({ ...draft, selection }, redact);
        expect(p.selection).toBe('password=[REDACTADO:clave_valor]');
        expect(matchesPreview(p, redact)).toBe(true);
      }
    }
  });
  it('[RF-TERMINAL-015] comprime la selección filtrada y mantiene estable el envío revisado', () => {
    const selection = Array<string>(1000).fill('en espera').join('\n');
    const p = previewConsultation({ ...draft, selection }, redact);
    expect(p.selection).toBe('en espera [líneas omitidas: 999]');
    expect(p.omittedLines).toBe(999);
    expect(p.redacted).toBe(false);
    expect(matchesPreview(p, redact)).toBe(true);
    expect(p.estimatedInput).toBeLessThan(100);
  });
  it('[RF-TERMINAL-014] filtra cabeceras cortas, completas y con variaciones de mayúsculas', () => {
    for (const scheme of ['Basic', 'Bearer', 'TOKEN']) {
      const clean = redact('Authorization: ' + scheme + ' xyz');
      expect(clean).not.toContain('xyz');
      expect(redact(clean)).toBe(clean);
    }
  });
  it('[RF-TERMINAL-013] no admite alterar destinatarios, coste o intercambio', () => {
    const preview = previewConsultation({ ...draft, mode: 'fusion' }, redact);
    expect(preview.sharing).toBe(true);
    expect(preview.calls).toBe(5);
    expect(matchesPreview({ ...preview, providers: ['claude-code'] }, redact)).toBe(false);
    expect(matchesPreview({ ...preview, calls: 1 }, redact)).toBe(false);
    expect(matchesPreview({ ...preview, sharing: false }, redact)).toBe(false);
    expect(matchesPreview({ ...preview, estimatedInput: 0 }, redact)).toBe(false);
  });
  it('[RF-SENTINEL-003] rechaza datos excesivos, campos de ejecución y presupuestos inválidos', () => {
    for (const patch of [
      { command: 'pwd' },
      { shell: 'cmd' },
      { budgetTokens: 0 },
      { selection: 'a'.repeat(20001) },
    ])
      expect(draftSchema.safeParse({ ...draft, ...patch }).success).toBe(false);
  });
});
