import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { AdvisorStatus } from '../../../shared/contracts/ipc/consultations';
import { ProviderQuota } from './ProviderQuota';

type AdvisorQuota = NonNullable<AdvisorStatus['quota']>;

const render = (quota?: AdvisorQuota) => renderToStaticMarkup(createElement(ProviderQuota, { quota }));
function reading(usedPercent: number): AdvisorQuota {
  return {
    checkedAt: Date.now(),
    windows: [{ durationMins: null, usedPercent, resetsAt: null }],
    limited: false,
    credits: 'unknown',
  };
}

describe('Cuota informada por el proveedor', () => {
  it('[RF-CORTEX-015] conserva desconocido, cero y créditos sin convertirlos en importes', () => {
    expect(render()).toContain('Sin datos');
    expect(render()).not.toContain('<meter');
    const empty = render({ ...reading(0), windows: [], credits: 'available' });
    expect(empty).toContain('Disponible');
    expect(empty).toContain('Sin datos');
    expect(empty).not.toMatch(/<meter|\$|%/);
    const zero = render(reading(0));
    expect(zero).toContain('100 % restante');
    expect(zero).toContain('Ventana 1');
    expect(zero).toContain('Renovación sin fecha');
  });
  it('[RF-CORTEX-015] las alertas proceden del consumo y del límite explícito, no del redondeo', () => {
    expect(render(reading(79.99))).not.toContain('Cuota baja');
    expect(render(reading(80))).toContain('Cuota baja');
    expect(render(reading(90))).toContain('Cuota crítica');
    expect(render(reading(99.999))).toContain('&lt; 0.01 % restante');
    expect(render(reading(100))).toContain('Cuota agotada');
    const limited = render({ ...reading(0), windows: [], limited: true });
    expect(limited).toContain('se alcanzó el límite');
    expect(limited).not.toContain('<meter');
  });
  it('[RF-CORTEX-015] descarta solo las ventanas vencidas y distingue el uso mensual adicional', () => {
    const src = reading(100);
    const partial = {
      ...src,
      credits: 'enabled' as const,
      extraUsedPercent: 83,
      windows: [
        { durationMins: 300, usedPercent: 100, resetsAt: src.checkedAt },
        { durationMins: 10080, usedPercent: 10, scope: 'sonnet' as const, resetsAt: null },
      ],
    };
    const result = render(partial);
    expect(result).toContain('Sonnet · 7 días');
    expect(result).toContain('90 % restante');
    expect(result).not.toContain('Cuota agotada');
    expect(result).toContain('Límite mensual adicional');
    expect(result).toContain('Cuota baja');
    expect(result).toContain('17 % restante');
    const stale = render({ ...partial, checkedAt: src.checkedAt - 15 * 60_000 });
    expect(stale).toContain('Lectura anterior');
    expect(stale).not.toMatch(/<meter|activado|%/);
  });
});
