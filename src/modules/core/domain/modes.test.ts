import { describe, expect, it } from 'vitest';
import {
  MODE_TEMPLATES,
  MODES,
  ModeTemplateRegistry,
  validateParticipants,
  validateTemplate,
  type AgentCandidate,
  type ModeTemplate,
} from './modes';

const sim = (id: string, enabled = true): AgentCandidate => ({ id, enabled, simulated: true });
const agents = ['codex', 'claude-code', 'metis', 'cuarto', 'quinto'].map((id) => sim(id));
const registry = new ModeTemplateRegistry();

describe('plantillas de modo', () => {
  it('[RF-MODE-001] hay una plantilla válida por cada uno de los seis modos', () => {
    expect(
      registry
        .list()
        .map((t) => t.mode)
        .sort(),
    ).toEqual([...MODES].sort());
    for (const t of MODE_TEMPLATES) expect(validateTemplate(t)).toEqual([]);
  });

  it('[RF-MODE-001] mínimos por modo según ARCHITECTURE §14.2', () => {
    const mins = Object.fromEntries(registry.list().map((t) => [t.mode, t.minParticipants]));
    expect(mins).toEqual({
      automatico: 1,
      manual: 1,
      comparar: 2,
      fusion: 2,
      revision_cruzada: 2,
      consejo: 2,
    });
    expect(registry.get('fusion').requiresSynthesizer).toBe(true);
  });

  it('[RF-MODE-001] el registro rechaza ciclos, primitivas desconocidas, dependencias inexistentes y límites inválidos', () => {
    const base = registry.get('fusion');
    const cyc: ModeTemplate = {
      ...base,
      steps: [
        { id: 'a', primitive: 'intercambio', dependsOn: ['b'] },
        { id: 'b', primitive: 'sintesis', dependsOn: ['a'] },
      ],
    };
    expect(validateTemplate(cyc)).toContain('ciclo');
    expect(() => new ModeTemplateRegistry([cyc])).toThrow();
    const unknown = {
      ...base,
      steps: [{ id: 'a', primitive: 'magia', dependsOn: ['z'] }],
    } as unknown as ModeTemplate;
    expect(validateTemplate(unknown)).toEqual(
      expect.arrayContaining(['primitiva_desconocida', 'dependencia_inexistente']),
    );
    expect(validateTemplate({ ...base, limits: { ...base.limits, maxRounds: 0 } })).toContain(
      'limites_invalidos',
    );
    expect(validateTemplate({ ...base, minParticipants: 0 })).toContain('minimo_invalido');
  });
});

describe('selección de participantes', () => {
  it('[RF-MODE-001] exige el mínimo del modo y rechaza duplicados', () => {
    expect(validateParticipants(registry.get('comparar'), { participants: ['codex'] }, agents)).toContain(
      'participantes_insuficientes',
    );
    expect(
      validateParticipants(registry.get('comparar'), { participants: ['codex', 'codex'] }, agents),
    ).toEqual(expect.arrayContaining(['participante_duplicado', 'participantes_insuficientes']));
    expect(validateParticipants(registry.get('manual'), { participants: ['codex'] }, agents)).toEqual([]);
  });

  it('[RN-007] Comparar admite cuatro agentes simulados y no hay máximo', () => {
    expect(
      validateParticipants(
        registry.get('comparar'),
        { participants: ['codex', 'claude-code', 'metis', 'cuarto'] },
        agents,
      ),
    ).toEqual([]);
    expect(
      validateParticipants(registry.get('comparar'), { participants: agents.map((a) => a.id) }, agents),
    ).toEqual([]);
  });

  it('[RF-MODE-001] Fusión exige un sintetizador que participe', () => {
    const t = registry.get('fusion');
    expect(validateParticipants(t, { participants: ['codex', 'metis'] }, agents)).toContain(
      'sintetizador_requerido',
    );
    expect(
      validateParticipants(t, { participants: ['codex', 'metis'], synthesizer: 'quinto' }, agents),
    ).toContain('sintetizador_no_participa');
    expect(
      validateParticipants(
        t,
        { participants: ['codex', 'claude-code', 'metis'], synthesizer: 'claude-code' },
        agents,
      ),
    ).toEqual([]);
  });

  it('[RN-021] rechaza agentes desconocidos, deshabilitados y la mezcla de simulados y reales', () => {
    const mixed = [...agents, { id: 'real', enabled: true, simulated: false }, sim('apagado', false)];
    const t = registry.get('comparar');
    expect(validateParticipants(t, { participants: ['codex', 'nadie'] }, mixed)).toContain(
      'participante_desconocido',
    );
    expect(validateParticipants(t, { participants: ['codex', 'apagado'] }, mixed)).toContain(
      'participante_deshabilitado',
    );
    expect(validateParticipants(t, { participants: ['codex', 'real'] }, mixed)).toContain(
      'mezcla_simulado_real',
    );
  });
});
