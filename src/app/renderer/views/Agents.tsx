// Agentes (RF-STUDIO-004, M1). Ningún agente real se muestra antes de superar sus controles (RN-021).
import { EmptyState, Panel, Unavailable, ViewHeader } from '../components/ui';

export default function Agents() {
  return (
    <>
      <ViewHeader icon="users" eyebrow="Agentes" title="Agentes">
        Estado, versión, autenticación, cuota y garantías de cada agente.
      </ViewHeader>
      <Panel title="Agentes conectados" actions={<Unavailable delivery="M1" />}>
        <EmptyState icon="shield" title="Ningún agente habilitado">
          Codex y Claude Code se habilitan solo tras superar sus pruebas de aislamiento y viabilidad.
        </EmptyState>
      </Panel>
    </>
  );
}
