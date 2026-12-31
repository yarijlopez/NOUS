import { Icon, type IconName } from '../components/Icon';
export function Glyph({ name, size = 16 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    columns: 'M3 4h18v16H3zM12 4v16',
    rows: 'M3 4h18v16H3zM3 12h18',
    single: 'M3 4h18v16H3z',
    acoplar: 'M3 4h18v16H3zM3 14h18M9 8l3 3 3-3',
    enviar: 'M12 20V4m-7 7 7-7 7 7',
    insertar: 'M20 5v7a3 3 0 0 1-3 3H4m5-5-5 5 5 5',
    error: 'M12 8v5m0 3h.01M4 4l4-2h8l6 6v8l-6 6H8l-6-6V8z',
    codigo: 'M8 6 2 12l6 6M16 6l6 6-6 6',
    volver: 'M20 12H4m7-7-7 7 7 7',
    pin: 'm7 10 7-7a4 4 0 0 1 6 6L10 19A5 5 0 1 1 3 12l10-9M8 14l7-7',
    down: 'M6 9l6 6 6-6',
    up: 'M6 15l6-6 6 6',
    find: 'M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z',
    full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    back: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
    clear: 'm4 13 10-10a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L11 20H8l-4-4a2 2 0 0 1 0-3Zm4-4 7 7m-4 4h10',
    codex: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    claude: 'M12 2v20M2 12h20M5 5l14 14M5 19 19 5M8 2.8l8 18.4M4 16l16-8M4 8l16 8M8 21.2l8-18.4',
    stop: 'M6 6h12v12H6z',
    keyboard: 'M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
    user: 'M12 13a4.5 4.5 0 1 0 0-9 4.5 4.5 0 1 0 0 9ZM4 21c.4-8 15.6-8 16 0',
    shell: 'M5 4h17l-3 16H2L5 4ZM9 8l4 4-6 4m6 0h3',
    gitbash: 'M3 12 12 3l9 9-9 9zM8 7l7 7M11 11v5',
    right: 'M9 6l6 6-6 6',
  };
  return paths[name] ? (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  ) : (
    <Icon name={name as IconName} size={size} />
  );
}
