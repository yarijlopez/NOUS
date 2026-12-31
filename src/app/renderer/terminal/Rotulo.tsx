import { useId } from 'react';

// Siluetas modulares en una cuadrícula de terminal. La luz corta el rótulo en tres franjas.
const letters: [number, string][] = [
  [0, 'M0 12V0H4V1H5V2H6V4H7V5H8V7H9V0H12V12H9V11H8V10H7V8H6V7H5V5H4V4H3V12Z'],
  [14, 'M2 0H10V1H11V2H12V10H11V11H10V12H2V11H1V10H0V2H1V1H2ZM3 3V9H4V10H8V9H9V3H8V2H4V3Z'],
  [28, 'M0 0H3V9H4V10H8V9H9V0H12V10H11V11H10V12H2V11H1V10H0Z'],
  [42, 'M2 0H12V2.5H3V5H10V6H11V7H12V10H11V11H10V12H0V9.5H9V7.5H2V6.5H1V5.5H0V2H1V1H2Z'],
];
const angular = 'M0 5H1V4H2V3H3V2H4V1H7V2H6V3H5V4H4V5H3V7H4V8H5V9H6V10H7V11H4V10H3V9H2V8H1V7H0Z';
const angles: [number, number][] = [
  [0, 1],
  [5, 1],
  [86, -1],
  [81, -1],
];
function Face({ d, id, accent = false }: { d: string; id: string; accent?: boolean }) {
  const c = (label: string) => 'url(#' + id + label + ')';
  return (
    <>
      <g strokeWidth=".135" strokeLinejoin="miter" fill="var(--rotulo-fondo)">
        <path d={d} transform="translate(.99 1.04)" stroke={c('borde')} />
        <path d={d} transform="translate(.54 .58)" stroke={c('borde')} />
      </g>
      <path d={d} fill={c(accent ? 'acento' : 'cuerpo')} stroke={c('biseles')} strokeWidth=".08" />
      <path d={d} fill={c('reticula')} />
    </>
  );
}
export function Rotulo() {
  const id = useId().replaceAll(':', '');
  return (
    <svg className="firma rotulo" role="img" viewBox="-.15 -.45 87.6 14" aria-label="<<NOUS>>">
      <title>{'<<NOUS>>'}</title>
      <defs>
        <linearGradient id={id + 'cuerpo'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--ice-top)" />
          <stop offset=".365" stopColor="var(--ice-front)" />
          <stop offset=".365" stopColor="var(--ice-bottom)" />
          <stop offset=".784" stopColor="var(--ice-bottom)" />
          <stop offset=".784" stopColor="var(--ice-side)" />
          <stop offset="1" stopColor="var(--ice-edge)" />
        </linearGradient>
        <linearGradient id={id + 'acento'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--ice-front)" />
          <stop offset=".345" stopColor="var(--ice-bottom)" />
          <stop offset=".345" stopColor="var(--ice-side)" />
          <stop offset=".79" stopColor="var(--ice-side)" />
          <stop offset=".79" stopColor="var(--ice-edge)" />
          <stop offset="1" stopColor="var(--ice-base)" />
        </linearGradient>
        <linearGradient id={id + 'borde'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--color-orbit)" />
          <stop offset=".82" stopColor="var(--ice-edge)" />
          <stop offset="1" stopColor="var(--ice-deep)" />
        </linearGradient>
        <linearGradient id={id + 'biseles'} x1="0" x2=".33" y1="0" y2="1">
          <stop stopColor="var(--edge-white)" stopOpacity=".8" />
          <stop offset="1" stopColor="var(--ice-front)" stopOpacity=".48" />
        </linearGradient>
        <pattern id={id + 'reticula'} patternUnits="userSpaceOnUse" width="1" height="1">
          <path d="M0 1V0H1" fill="none" stroke="var(--ice-deep)" opacity=".16" strokeWidth=".075" />
          <rect x=".07" y=".08" width=".9" height=".025" fill="var(--edge-white)" opacity=".19" />
        </pattern>
      </defs>
      <g fillRule="evenodd" className="word">
        {letters.map(([x, d]) => (
          <g key={x} transform={'translate(' + (x + 16) + ' 0)'}>
            <Face id={id} d={d} />
          </g>
        ))}
        {angles.map(([x, sign], i) => (
          <g key={x} transform={'translate(' + x + ' 0)scale(' + sign + ' 1)'} opacity={i % 2 ? 1 : 0.52}>
            <Face id={id} d={angular} accent />
          </g>
        ))}
      </g>
    </svg>
  );
}
