import { useId } from 'react';

// Tres caras de la marca de NOUS. Una retícula común conserva los píxeles cuadrados.
function reticula() {
  const capas = Array.from({ length: 3 }, () => Array.from({ length: 7 }, () => ''));
  for (let j = -24; j <= 24; j++) {
    for (let i = -21; i <= 21; i++) {
      const x = i * 3;
      const y = j * 3;
      const u = Math.abs(x) / 63;
      const v = y / 36;
      if (Math.abs(v) > 2 - u + 0.001) continue;
      const cara = v <= -u ? 0 : x < 0 ? 1 : 2;
      const a = cara === 0 ? (-v + x / 63) / 2 : u;
      const b = cara === 0 ? (-v - x / 63) / 2 : (v + u) / 2;
      const borde = Math.min(a, b, 1 - a, 1 - b);
      const reflejo = Math.max(0, 1 - Math.abs(a + b * 0.33 - 0.51) * 10);
      const luz = 0.74 * Math.exp(-borde * 8) + 0.22 * reflejo + 0.08 * Math.sin(x * 5 + y * 9);
      const nivel = Math.max(0, Math.min(6, Math.round(luz * 7)));
      const d = 1.08 + nivel * 0.21 + (cara === 0 ? 0.13 : 0);
      const capa = capas[cara];
      if (capa)
        capa[nivel] +=
          'M' +
          (x - d / 2).toFixed(2) +
          ' ' +
          (y - d / 2).toFixed(2) +
          'h' +
          d.toFixed(2) +
          'v' +
          d.toFixed(2) +
          'h-' +
          d.toFixed(2) +
          'Z';
    }
  }
  return capas;
}

const puntos = reticula();
const aristas = 'M0 -72 63 -36V36L0 72 -63 36V-36ZM-63 -36 0 0 63 -36M0 0V72';
const vertices = [
  [0, -72],
  [63, -36],
  [63, 36],
  [0, 72],
  [-63, 36],
  [-63, -36],
  [0, 0],
];
const estrellas: [number, number, string, number][] = [
  [-88, 9, 'var(--n-cielo)', 4.8],
  [83, -45, 'var(--n-ambar)', 4.2],
  [76, 49, 'var(--n-lila)', 3.8],
];

export function Emblema() {
  const id = useId();
  const luz = 'url(#' + id + '-luz)';
  return (
    <svg
      viewBox="-108 -82 216 164"
      width="216"
      height="164"
      className="nous-emblema"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
    >
      <defs>
        <radialGradient id={id + '-luz'}>
          <stop stopColor="var(--n-cielo)" stopOpacity=".88" />
          <stop offset=".38" stopColor="var(--n-cielo)" stopOpacity=".28" />
          <stop offset="1" stopColor="var(--n-azul)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + '-top'} x2=".87" y2=".77">
          <stop stopColor="var(--n-cielo)" />
          <stop offset=".57" stopColor="var(--n-hielo)" />
          <stop offset="1" stopColor="var(--n-cielo)" />
        </linearGradient>
        <linearGradient id={id + '-left'} x2=".6" y2="1">
          <stop stopColor="var(--n-hielo)" />
          <stop offset=".45" stopColor="var(--n-cielo)" />
          <stop offset="1" stopColor="var(--n-azul)" />
        </linearGradient>
        <linearGradient id={id + '-right'} x2=".25" y2="1">
          <stop stopColor="var(--n-cielo)" />
          <stop offset=".65" stopColor="var(--n-azul)" />
          <stop offset="1" stopColor="var(--n-lila)" />
        </linearGradient>
      </defs>
      <g fill="none" strokeWidth=".65">
        <path d="M-99 31C-105 10 -41 -12 -5 -22S93 -50 99 -31" stroke="var(--n-cielo)" opacity=".32" />
        <ellipse
          rx="94"
          ry="25"
          transform="rotate(27)"
          stroke="var(--n-lila)"
          opacity=".36"
          strokeDasharray="1.6 3.3"
        />
        <path d="M0 -72V0L63 36M0 0 -63 36" stroke="var(--n-cielo)" strokeDasharray="1.5 3" opacity=".46" />
      </g>
      <circle r="64" fill={luz} opacity=".13" />
      {puntos.map((cara, f) => (
        <g key={f} fill={'url(#' + id + '-' + ['top', 'left', 'right'][f] + ')'}>
          {cara.map((d, n) => (
            <path key={n} d={d} opacity={Math.min(1, ([0.51, 0.34, 0.19][f] ?? 0) + n * 0.12)} />
          ))}
        </g>
      ))}
      <g fill="none" strokeLinejoin="round">
        <path d={aristas} stroke="var(--n-cielo)" strokeWidth="4" opacity=".09" />
        <path d={aristas} stroke="var(--n-cielo)" strokeWidth="1.5" opacity=".53" />
        <path d={aristas} stroke="var(--n-hielo)" strokeWidth=".87" strokeDasharray="2.2 .82" />
        <path d="M-31.5 -54 31.5 -18" stroke="var(--n-hielo)" strokeWidth="1.6" strokeDasharray="1.9 1.5" />
      </g>
      {vertices.map(([x, y], i) => (
        <g transform={'translate(' + x + ' ' + y + ')'} key={i}>
          <circle r={i === 6 ? 12 : 6.5} fill={luz} />
          <rect x="-1.5" y="-1.5" width="3" height="3" fill="var(--n-centro)" />
        </g>
      ))}
      <path
        d="M-99 31C-93 50 -31 31 5 22S105 -10 99 -31"
        fill="none"
        stroke="var(--n-cielo)"
        strokeWidth=".8"
        opacity=".61"
      />
      {estrellas.map(([x, y, c, r], i) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ') scale(' + r + ')'} fill={c}>
          <circle r="1.85" opacity=".055" />
          <circle r=".97" opacity=".15" />
          <path d="M0 -1.38Q.12 -.17 1.08 0 .12 .17 0 1.38Q-.12 .17 -1.08 0-.12 -.17 0-1.38" />
          <circle r=".23" fill="var(--n-centro)" />
        </g>
      ))}
    </svg>
  );
}
