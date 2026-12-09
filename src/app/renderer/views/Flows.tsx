// Flujos de trabajo (RF-STUDIO-005): los seis modos, deshabilitados con su entrega (RN-021).
import { Icon } from '../components/Icon';
import { Panel, Unavailable, ViewHeader } from '../components/ui';
import { MODES } from './modes';

export default function Flows() {
  return (
    <>
      <ViewHeader icon="route" eyebrow="Flujos de trabajo" title="Flujos de trabajo">
        Los seis modos de colaboración entre agentes y sus plantillas.
      </ViewHeader>
      <ul className="grid grid-cols-3 gap-4 max-[1250px]:grid-cols-2">
        {MODES.map((m) => (
          <li key={m.id} data-mode={m.id}>
            <Panel className="h-full opacity-80">
              <div className="flex items-start justify-between gap-2">
                <span className="grid size-[37px] place-items-center rounded-primary bg-sub text-muted">
                  <Icon name={m.icon} />
                </span>
                <Unavailable delivery={m.delivery} />
              </div>
              <h2 className="mt-3 text-md font-[670] text-ink">{m.name}</h2>
              <p className="mt-1 text-xs text-muted">{m.description}</p>
            </Panel>
          </li>
        ))}
      </ul>
    </>
  );
}
