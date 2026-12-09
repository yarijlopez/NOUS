// Proyectos (RF-STUDIO-003). El registro llega en M0 con Memory y PostgreSQL aprovisionado.
import { EmptyState, Panel, Unavailable, ViewHeader } from '../components/ui';

export function Projects() {
  return (
    <>
      <ViewHeader icon="folder" eyebrow="Proyectos" title="Proyectos">
        Carpetas registradas con su estado de Git y su contexto.
      </ViewHeader>
      <Panel title="Proyectos registrados" actions={<Unavailable delivery="M0" />}>
        <EmptyState icon="folder" title="Ningún proyecto registrado">
          El registro de carpetas necesita la base local de NOUS, que se aprovisiona con tu autorización.
        </EmptyState>
      </Panel>
    </>
  );
}
