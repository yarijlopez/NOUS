import { describe, expect, it } from 'vitest';
import {
  ACTIVE_STATES,
  allowedEvents,
  RUN_STATES,
  TERMINAL_STATES,
  transition,
  TRANSITIONS,
  type RunEvent,
  type RunEventType,
  type RunState,
} from './run-state-machine';

const ev = (type: Exclude<RunEventType, 'decision_requerida'>): RunEvent => ({ type });

// Tabla de REQUIREMENTS §13.1 transcrita a mano como oráculo independiente de la implementación.
const EXPECTED: readonly [RunState, RunEvent, RunState][] = [
  ['borrador', ev('encolar'), 'en_cola'],
  ['borrador', ev('enviar'), 'preparando_contexto'],
  ['en_cola', ev('recursos_disponibles'), 'preparando_contexto'],
  ['preparando_contexto', ev('contexto_listo'), 'en_ejecucion'],
  ['preparando_contexto', { type: 'decision_requerida', cause: 'autenticacion' }, 'esperando_aprobacion'],
  ['preparando_contexto', { type: 'decision_requerida', cause: 'presupuesto_duro' }, 'esperando_aprobacion'],
  ['preparando_contexto', ev('fallo_no_recuperable'), 'fallida'],
  ['en_ejecucion', { type: 'decision_requerida', cause: 'resultado_listo' }, 'esperando_aprobacion'],
  ['en_ejecucion', { type: 'decision_requerida', cause: 'accion_sensible' }, 'esperando_aprobacion'],
  ['en_ejecucion', { type: 'decision_requerida', cause: 'presupuesto_duro' }, 'esperando_aprobacion'],
  ['en_ejecucion', { type: 'decision_requerida', cause: 'autenticacion' }, 'esperando_aprobacion'],
  ['en_ejecucion', ev('fallo_no_recuperable'), 'fallida'],
  ['esperando_aprobacion', ev('accion_resuelta'), 'en_ejecucion'],
  ['esperando_aprobacion', ev('aprobar_cambios'), 'aplicando_cambios'],
  ['esperando_aprobacion', ev('aprobar_sin_cambios'), 'completada'],
  ['esperando_aprobacion', ev('rechazar_resultado'), 'rechazada'],
  ['aplicando_cambios', ev('aplicacion_verificada'), 'completada'],
  ['aplicando_cambios', ev('fallo_no_recuperable'), 'fallida'],
  ['en_cola', ev('cancelar'), 'cancelando'],
  ['preparando_contexto', ev('cancelar'), 'cancelando'],
  ['en_ejecucion', ev('cancelar'), 'cancelando'],
  ['esperando_aprobacion', ev('cancelar'), 'cancelando'],
  ['cancelando', ev('cancelacion_confirmada'), 'cancelada'],
  ['preparando_contexto', ev('interrupcion_detectada'), 'interrumpida'],
  ['en_ejecucion', ev('interrupcion_detectada'), 'interrumpida'],
  ['esperando_aprobacion', ev('interrupcion_detectada'), 'interrumpida'],
  ['aplicando_cambios', ev('interrupcion_detectada'), 'interrumpida'],
  ['cancelando', ev('interrupcion_detectada'), 'interrumpida'],
  ['interrumpida', ev('reanudar'), 'preparando_contexto'],
  ['interrumpida', ev('restaurar_aprobacion'), 'esperando_aprobacion'],
  ['interrumpida', ev('cerrar'), 'cancelada'],
];

describe('máquina de estados de la ejecución', () => {
  it('[RF-CORE-006] acepta todas las transiciones de REQUIREMENTS §13.1', () => {
    for (const [from, event, to] of EXPECTED) {
      const r = transition(from, event);
      expect(r, `${from} --${event.type}-->`).toMatchObject({ ok: true, from, to });
    }
  });

  it('[RF-CORE-006] la tabla no contiene transiciones ajenas a §13.1', () => {
    const expectedKeys = new Set(EXPECTED.map(([f, e, t]) => `${f}|${e.type}|${t}`));
    for (const t of TRANSITIONS)
      expect(expectedKeys.has(`${t.from}|${t.on}|${t.to}`), `${t.from}|${t.on}|${t.to}`).toBe(true);
  });

  it('[RF-CORE-006] rechaza sin efectos cualquier otra combinación de estado y evento', () => {
    const allowed = new Set(EXPECTED.map(([f, e]) => `${f}|${e.type}`));
    const events: RunEventType[] = [
      'enviar',
      'encolar',
      'recursos_disponibles',
      'contexto_listo',
      'fallo_no_recuperable',
      'accion_resuelta',
      'aprobar_cambios',
      'aprobar_sin_cambios',
      'rechazar_resultado',
      'aplicacion_verificada',
      'cancelar',
      'cancelacion_confirmada',
      'interrupcion_detectada',
      'reanudar',
      'restaurar_aprobacion',
      'cerrar',
    ];
    let rejected = 0;
    for (const s of RUN_STATES)
      for (const e of events)
        if (!allowed.has(`${s}|${e}`)) {
          const r = transition(s, { type: e } as RunEvent);
          expect(r.ok, `${s}|${e}`).toBe(false);
          rejected++;
        }
    expect(rejected).toBeGreaterThan(150);
  });

  it('[RF-CORE-006] los estados terminales no admiten ningún evento', () => {
    for (const s of TERMINAL_STATES) {
      expect(allowedEvents(s)).toEqual([]);
      expect(transition(s, ev('cancelar'))).toEqual({ ok: false, from: s, reason: 'estado_terminal' });
      expect(transition(s, ev('interrupcion_detectada'))).toMatchObject({ ok: false });
    }
  });

  it('[RF-CORE-008] no se cancela durante aplicando_cambios (regla 3)', () => {
    expect(transition('aplicando_cambios', ev('cancelar'))).toEqual({
      ok: false,
      from: 'aplicando_cambios',
      reason: 'aplicando_cambios_no_cancelable',
    });
  });

  it('[RF-CORE-006] la guarda impide pedir el resultado antes de ejecutar (regla 5)', () => {
    expect(
      transition('preparando_contexto', { type: 'decision_requerida', cause: 'resultado_listo' }),
    ).toMatchObject({
      ok: false,
      reason: 'guarda_rechazada',
    });
  });

  it('[RF-CORE-009] toda ejecución activa puede interrumpirse; borrador y en_cola se conservan (regla 7)', () => {
    for (const s of ACTIVE_STATES)
      expect(transition(s, ev('interrupcion_detectada'))).toMatchObject({ ok: true, to: 'interrumpida' });
    expect(transition('borrador', ev('interrupcion_detectada')).ok).toBe(false);
    expect(transition('en_cola', ev('interrupcion_detectada')).ok).toBe(false);
  });

  it('[RF-CORE-006] un evento duplicado tras la transición se rechaza', () => {
    const first = transition('cancelando', ev('cancelacion_confirmada'));
    expect(first).toMatchObject({ ok: true, to: 'cancelada' });
    expect(transition('cancelada', ev('cancelacion_confirmada')).ok).toBe(false);
  });

  it('[RF-CORE-006] devuelve efectos como descripciones, sin ejecutarlos', () => {
    expect(transition('en_ejecucion', ev('cancelar'))).toMatchObject({
      effects: [{ kind: 'propagar_cancelacion' }],
    });
    expect(
      transition('en_ejecucion', { type: 'decision_requerida', cause: 'resultado_listo' }),
    ).toMatchObject({
      effects: [{ kind: 'solicitar_aprobacion', cause: 'resultado_listo' }],
    });
  });
});
