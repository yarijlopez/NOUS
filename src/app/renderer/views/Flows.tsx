// Flujos de trabajo (RF-STUDIO-005): los seis modos y sus plantillas. La versión real de cada modo llega en su entrega;
// en M0 todos pueden probarse como demostración simulada desde el Centro de control (RN-021).
import { Icon } from '../components/Icon';
import { Panel, SimulationTag, Unavailable, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';
import { actions } from '../state/store';
import { MODES } from './modes';

export default function Flows() {
  return (
    <>
      <ViewHeader icon="route" eyebrow={t('vista.flows')} title={t('vista.flows')}>
        {t('flujos.descripcion')}
      </ViewHeader>
      <ul className="grid grid-cols-3 gap-4 max-[1250px]:grid-cols-2">
        {MODES.map((m) => (
          <li key={m.id} data-mode={m.id}>
            <Panel className="h-full">
              <div className="flex items-start justify-between gap-2">
                <span className="grid size-[37px] place-items-center rounded-primary bg-sub text-muted">
                  <Icon name={m.icon} />
                </span>
                <Unavailable delivery={m.delivery} />
              </div>
              <h2 className="mt-3 text-md font-[670] text-ink">{m.name}</h2>
              <p className="mt-1 text-xs text-muted">{m.description}</p>
              <p className="mt-2 font-mono text-xs text-muted">{m.steps}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <SimulationTag />
                <button
                  type="button"
                  onClick={() => actions.setView('control')}
                  className="inline-flex min-h-6 items-center text-sm font-[650] text-accent-ink hover:underline"
                >
                  {t('flujos.probar')}
                </button>
              </div>
            </Panel>
          </li>
        ))}
      </ul>
    </>
  );
}
