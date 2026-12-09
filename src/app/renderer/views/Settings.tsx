// Configuración (RF-STUDIO-008): apariencia y diagnóstico reales; el resto, marcado por entrega.
import { Panel, Unavailable, ViewHeader } from '../components/ui';
import { uiStore, useUi, type ThemePreference } from '../state/ui-store';
import { useSystemInfo } from '../state/use-system-info';

const THEMES: ReadonlyArray<{ id: ThemePreference; label: string }> = [
  { id: 'system', label: 'Sistema' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
];

const PENDING: ReadonlyArray<{ title: string; delivery: string }> = [
  { title: 'Presupuestos', delivery: 'M1' },
  { title: 'Políticas de seguridad', delivery: 'M1' },
  { title: 'Copias de seguridad', delivery: 'M1' },
];

function Diagnostics() {
  const info = useSystemInfo();
  if (info.status === 'cargando') return <p className="text-md text-muted">Cargando</p>;
  if (info.status === 'error')
    return <p className="text-md text-danger">No se pudo leer el diagnóstico ({info.code}).</p>;
  const rows: Array<[string, string]> = [
    ['Entorno', info.info.environment],
    ['Versión de NOUS', info.info.appVersion],
    ['Contrato IPC', `v${info.info.contractVersion}`],
    ['Electron', info.info.versions.electron],
    ['Chromium', info.info.versions.chrome],
    ['Node.js', info.info.versions.node],
    ['Plataforma', info.info.platform],
  ];
  return (
    <dl className="grid grid-cols-[180px_1fr] gap-y-2 text-sm" data-testid="diagnostics">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="font-mono text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Settings() {
  const theme = useUi((s) => s.theme);
  const motion = useUi((s) => s.motion);
  return (
    <>
      <ViewHeader icon="settings" eyebrow="Configuración" title="Configuración">
        Apariencia, accesibilidad, políticas, copias y diagnóstico.
      </ViewHeader>
      <div className="grid grid-cols-2 gap-5 max-[1030px]:grid-cols-1">
        <Panel title="Apariencia">
          <fieldset>
            <legend className="mb-2 text-sm text-muted">Tema</legend>
            <div role="radiogroup" className="flex gap-2">
              {THEMES.map((o) => (
                <label
                  key={o.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-control border px-[13px] py-2.5 text-md font-[650] ${
                    theme === o.id
                      ? 'border-accent bg-accent-soft text-accent-ink'
                      : 'border-line bg-panel text-muted'
                  }`}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={o.id}
                    checked={theme === o.id}
                    onChange={() => uiStore.set({ theme: o.id })}
                    className="accent-[var(--color-accent)]"
                  />
                  {o.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5 flex items-center justify-between gap-3">
            <span id="motion-label" className="text-md text-ink">
              Reducir movimiento
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={motion === 'reduced'}
              aria-labelledby="motion-label"
              onClick={() => uiStore.set({ motion: motion === 'reduced' ? 'system' : 'reduced' })}
              className={`relative h-5 w-[35px] rounded-[11px] border border-line transition-colors duration-200 ${
                motion === 'reduced' ? 'bg-accent' : 'bg-sub'
              }`}
            >
              <span
                className={`absolute top-[2px] size-3.5 rounded-full transition-transform duration-200 ${
                  motion === 'reduced' ? 'translate-x-[17px] bg-button-ink' : 'translate-x-[2px] bg-faint'
                }`}
              />
            </button>
          </div>
          <p className="mt-4 text-xs text-muted">
            Idioma: español. Conservar estas preferencias entre sesiones llegará con el canal de preferencias
            de M0.
          </p>
        </Panel>

        <Panel title="Diagnóstico">
          <Diagnostics />
        </Panel>

        {PENDING.map((p) => (
          <Panel key={p.title} title={p.title} actions={<Unavailable delivery={p.delivery} />}>
            <p className="text-md text-muted">Sin opciones en esta entrega.</p>
          </Panel>
        ))}
      </div>
    </>
  );
}
