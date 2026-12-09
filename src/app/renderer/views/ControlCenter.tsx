// Centro de control (RF-STUDIO-002): estructura de M0. Sin agentes ni ejecuciones inventadas (RN-021).
import { Icon } from '../components/Icon';
import { EmptyState, Panel, Pill, Unavailable, ViewHeader } from '../components/ui';
import { MODES } from './modes';

export function ControlCenter() {
  return (
    <>
      <ViewHeader icon="grid" eyebrow="Centro de control" title="Centro de control">
        Elige proyecto, agentes y modo; sigue la ejecución y revisa sus resultados.
      </ViewHeader>

      <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-5 max-[1030px]:grid-cols-1">
        <div className="flex flex-col gap-5">
          <Panel title="Proyecto activo" actions={<Unavailable delivery="M0" />}>
            <p className="text-md text-muted">
              Ningún proyecto registrado. El registro necesita la base local aprovisionada con tu
              autorización.
            </p>
          </Panel>

          <Panel title="Nueva tarea" actions={<Unavailable delivery="M1" />}>
            <label htmlFor="composer" className="sr-only">
              Descripción de la tarea
            </label>
            <textarea
              id="composer"
              disabled
              rows={3}
              placeholder="Describe la tarea para tus agentes"
              className="w-full resize-none rounded-composer border border-line bg-sub p-3 text-base text-ink shadow-[inset_0_1px_0_var(--color-glass-edge)] placeholder:text-faint disabled:opacity-70"
            />
            <div className="mt-3 flex items-center gap-2">
              <label className="text-sm text-muted" htmlFor="agent">
                Agente
              </label>
              <select
                id="agent"
                disabled
                className="rounded-sm border border-line bg-panel px-[9px] py-[7px] text-sm text-muted"
              >
                <option>Sin agentes conectados</option>
              </select>
            </div>
            <fieldset className="mt-4" disabled>
              <legend className="mb-2 text-sm text-muted">Modo</legend>
              <div className="grid grid-cols-3 gap-2 max-[1250px]:grid-cols-2">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled
                    title={`Disponible en ${m.delivery}`}
                    className="flex items-center gap-2 rounded-[10px] border border-line bg-panel px-3 py-2.5 text-md text-muted opacity-70"
                  >
                    <Icon name={m.icon} size={16} />
                    {m.name}
                  </button>
                ))}
              </div>
            </fieldset>
          </Panel>

          <Panel title="Ejecución en curso">
            <EmptyState icon="clock" title="Sin ejecución en curso">
              Las ejecuciones y sus pasos aparecerán aquí cuando haya agentes disponibles.
            </EmptyState>
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel title="Mapa neuronal" actions={<Pill icon="info">Pendiente de M0</Pill>}>
            <div
              role="img"
              aria-label="Mapa neuronal pendiente: no hay agentes que representar"
              className="grid aspect-[4/3] place-items-center rounded-map border border-line bg-sub"
            >
              <div className="text-center">
                <Icon name="logo" size={34} className="mx-auto text-faint" />
                <p className="mt-2 text-md text-muted">Sin agentes que representar.</p>
              </div>
            </div>
          </Panel>

          <Panel title="Resultados">
            <EmptyState icon="layers" title="Sin resultados">
              Resumen, cambios y registro de cada ejecución, por pestañas.
            </EmptyState>
          </Panel>
        </div>
      </div>
    </>
  );
}
