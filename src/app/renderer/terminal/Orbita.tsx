import { useId } from 'react';

// La distancia entre vecinos se calcula en 3D, antes de proyectar los nodos.
function redEsferica() {
  let seed = 47921;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const nodes = Array.from({ length: 101 }, (_, id) => {
    const a = id * 2.399963 + (random() - 0.5) * 0.34;
    const h = id < 77 ? 1 - (2 * (id + 0.5)) / 77 : random() * 2 - 1;
    const r = id < 77 ? 43 + random() * 9 : 12 + random() * 25;
    const w = r * Math.sqrt(1 - h * h);
    const x = w * Math.cos(a);
    const y = h * r;
    const z = w * Math.sin(a);
    const depth = (z + 53) / 106;
    return {
      id,
      x,
      y,
      z,
      depth,
      size: (0.62 + random() * 0.83) * (0.68 + depth * 0.62),
      violet: x > 6 && y > 3 && random() < 0.43,
      bright: depth > 0.43 && random() < 0.18,
    };
  }).sort((a, b) => a.z - b.z);
  const edges = new Map<
    string,
    { key: string; p: (typeof nodes)[number]; q: (typeof nodes)[number]; alpha: number }
  >();
  for (const p of nodes) {
    const distance = (q: typeof p) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
    const near = nodes.filter((q) => q !== p).sort((a, b) => distance(a) - distance(b));
    for (const q of near.slice(0, p.bright ? 7 : 3 + Math.floor(random() * 2))) {
      const key = p.id < q.id ? p.id + '-' + q.id : q.id + '-' + p.id;
      edges.set(key, { key, p, q, alpha: 0.11 + (0.37 * (p.depth + q.depth)) / 2 });
    }
  }
  return { nodes, edges: [...edges.values()] };
}

const { nodes, edges } = redEsferica();

export function Orbita({ agente }: { agente: string }) {
  const id = useId();
  const cyan = 'var(--color-agent-codex, #7cd5ff)';
  const amber = 'var(--color-agent-claude, #ffb186)';
  const lavender = 'var(--color-agent-metis, #b5a1ff)';
  const color = agente === 'claude' ? amber : cyan;
  const glow = 'url(#' + id + ')';
  return (
    <svg
      width="210"
      height="135"
      viewBox="-105 -67.5 210 135"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', marginInline: 'auto', maxWidth: '100%', flexShrink: 0 }}
    >
      <defs>
        <radialGradient id={id}>
          <stop stopColor={color} stopOpacity=".87" />
          <stop offset=".28" stopColor={color} stopOpacity=".34" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r="66" fill={glow} opacity=".16" />
      <g fill="none" strokeWidth=".55">
        <ellipse rx="86" ry="21" transform="rotate(-18)" stroke={color} opacity=".22" />
        <ellipse
          rx="74"
          ry="31"
          transform="rotate(29)"
          stroke={lavender}
          opacity=".2"
          strokeDasharray="2 3.5"
        />
        {edges.map(({ key, p, q, alpha }) => (
          <line
            key={key}
            x1={p.x}
            y1={p.y}
            x2={q.x}
            y2={q.y}
            stroke={p.violet || q.violet ? lavender : color}
            opacity={alpha}
            strokeWidth={p.bright ? '.85' : '.62'}
          />
        ))}
      </g>
      {nodes.map(({ id, x, y, bright, violet, size, depth }) => (
        <g key={id} transform={'translate(' + x + ' ' + y + ')'}>
          {bright && <circle r={size * 6} fill={glow} />}
          <circle
            r={bright ? size * 1.4 : size}
            fill={violet ? lavender : color}
            opacity={bright ? 1 : 0.38 + depth * 0.62}
          />
          {bright && <circle r={size * 0.74} fill="#f5fbff" />}
        </g>
      ))}
      <g transform="rotate(-18)" fill={color}>
        <path d="M-86 0A86 21 0 0 0 86 0" fill="none" stroke={color} opacity=".34" strokeWidth=".55" />
        <circle cx="-72" cy="11.48" r="1.25" />
        <circle cx="81" cy="-7.05" r="5" fill={glow} />
        <circle cx="81" cy="-7.05" r="1.45" />
      </g>
      <g fill={lavender} transform="rotate(29)">
        <circle cx="-68" cy="-12.24" r=".95" />
        <circle cx="63" cy="16.26" r="1.3" />
      </g>
    </svg>
  );
}
