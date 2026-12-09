// Skills (RF-STUDIO-006, M3).
import { EmptyState, Panel, Unavailable, ViewHeader } from '../components/ui';

export default function Skills() {
  return (
    <>
      <ViewHeader icon="layers" eyebrow="Skills" title="Skills">
        Skills administradas por NOUS, su estado y su procedencia.
      </ViewHeader>
      <Panel title="Skills administradas" actions={<Unavailable delivery="M3" />}>
        <EmptyState icon="layers" title="Sin Skills administradas">
          La administración de Skills para los agentes llega en M3.
        </EmptyState>
      </Panel>
    </>
  );
}
