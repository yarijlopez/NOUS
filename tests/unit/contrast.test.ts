// Contraste WCAG 2.2 de los pares de tokens de Arctic Glass en los dos temas (DESIGN_SYSTEM §9: A11Y-02, A11Y-03).
// Las superficies translúcidas se componen sobre el fondo; no incluye el degradado de aurora ni el desenfoque, que se
// validan visualmente (DP-09 sigue abierta).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type RGBA = readonly [number, number, number, number];
const css = readFileSync(
  resolve(__dirname, '..', '..', 'src', 'app', 'renderer', 'styles', 'app.css'),
  'utf8',
);

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
  return Object.fromEntries(
    [...body.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', (m[2] ?? '').trim()]),
  );
}
const light = block('@theme {');
const dark = { ...light, ...block("[data-theme='dark'] {") };

function parse(v: string): RGBA {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(v);
  if (hex) return [parseInt(hex[1] ?? '0', 16), parseInt(hex[2] ?? '0', 16), parseInt(hex[3] ?? '0', 16), 1];
  const m = /^rgba\(([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)\)$/.exec(v);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  throw new Error(`Color no reconocido: ${v}`);
}
const over = (top: RGBA, base: RGBA): RGBA => {
  const mix = (t: number, b: number) => t * top[3] + b * (1 - top[3]);
  return [mix(top[0], base[0]), mix(top[1], base[1]), mix(top[2], base[2]), 1];
};
const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = (c: RGBA) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
const ratio = (a: RGBA, b: RGBA) => {
  const x = Math.max(lum(a), lum(b));
  const y = Math.min(lum(a), lum(b));
  return (x + 0.05) / (y + 0.05);
};

describe.each([
  ['claro', light],
  ['oscuro', dark],
] as const)('contraste del tema %s', (_name, t) => {
  const c = (k: string) => parse(t[k] ?? '');
  const bg = c('bg');
  const panel = over(c('panel'), bg);
  const sub = over(c('sub'), panel);
  const soft = (k: string) => over(c(k), panel);

  it.each([
    ['ink', 'bg'],
    ['ink', 'panel'],
    ['ink', 'sub'],
    ['muted', 'bg'],
    ['muted', 'panel'],
    ['muted', 'sub'],
    ['accent-ink', 'accent-soft'],
    ['success', 'success-soft'],
    // Pastilla de espera: en el tema claro, #8A5A0A en lugar del #96620C de DESIGN_SYSTEM §4 (4,42:1), por
    // decisión de la usuaria sobre OBS-M0-11; el documento rector se actualiza con una solicitud de cambio.
    ['warning', 'warning-soft'],
    ['danger', 'danger-soft'],
    ['agent-claude', 'panel'],
    ['agent-codex', 'panel'],
    ['agent-metis', 'panel'],
    ['button-ink', 'accent'],
    ['map-ink', 'map'],
    ['map-muted', 'map'],
    ['map-approval', 'map'],
    ['map-running', 'map'],
  ])('[RNF-ACC-001] [A11Y-03] texto %s sobre %s ≥ 4,5:1', (fg, surface) => {
    const base =
      surface === 'bg'
        ? bg
        : surface === 'panel'
          ? panel
          : surface === 'sub'
            ? sub
            : surface.endsWith('soft')
              ? soft(surface)
              : c(surface);
    expect(ratio(over(c(fg), base), base)).toBeGreaterThanOrEqual(4.5);
  });

  it('[RNF-ACC-001] [A11Y-02] el anillo de foco contrasta al menos 3:1 con el fondo y el panel', () => {
    expect(ratio(c('focus'), bg)).toBeGreaterThanOrEqual(3);
    expect(ratio(c('focus'), panel)).toBeGreaterThanOrEqual(3);
  });
});
