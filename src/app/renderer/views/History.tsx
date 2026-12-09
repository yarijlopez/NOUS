// Historial (RF-STUDIO-007, M1).
import { EmptyState, Panel, Unavailable, ViewHeader } from '../components/ui';

export default function History() {
  return (
    <>
      <ViewHeader icon="clock" eyebrow="Historial" title="Historial">
        Ejecuciones anteriores con filtros y detalle.
      </ViewHeader>
      <Panel title="Ejecuciones" actions={<Unavailable delivery="M1" />}>
        <EmptyState icon="clock" title="Sin ejecuciones">
          El historial se llena cuando existan ejecuciones reales.
        </EmptyState>
      </Panel>
    </>
  );
}
