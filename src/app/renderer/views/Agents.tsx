// Agentes (RF-STUDIO-004, M1). En M0 solo existen los agentes simulados de la demostración, siempre etiquetados; ningún
// agente real se muestra ni se habilita antes de superar sus controles (RN-021).
import { ProviderStatus } from './ProviderStatus';
import { Panel, Pill, SimulationTag, Unavailable, ViewHeader, EmptyState } from '../components/ui';
import { t } from '../i18n/es';
import { useStore } from '../state/store';

const AGENT_TEXT: Record<string, string> = {
  'agent.claude': 'text-agent-claude',
  'agent.codex': 'text-agent-codex',
  'agent.metis': 'text-agent-metis',
};

export default function Agents() {
  const projectId = useStore((s) => s.projects?.activeProjectId);
  const agents = useStore((s) => s.agents);
  const simulated = agents.filter((a) => a.simulated);
  return (
    <>
      <ViewHeader icon="users" eyebrow={t('vista.agents')} title={t('vista.agents')}>
        {t('agentes.descripcion')}
      </ViewHeader>
      <div className="flex flex-col gap-5">
        {projectId ? (
          <ProviderStatus projectId={projectId} key={projectId} />
        ) : (
          <Panel title={t('agentes.reales')} actions={<Unavailable delivery="M1" />}>
            <EmptyState icon="shield" title={t('agentes.ninguno.titulo')}>
              {t('agentes.ninguno.texto')}
            </EmptyState>
          </Panel>
        )}
        <Panel title={t('agentes.simulados')} actions={<SimulationTag />}>
          {simulated.length === 0 ? (
            <p className="text-md text-muted">{t('agentes.simulados.sinBase')}</p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 max-[1250px]:grid-cols-2" data-testid="simulated-agents">
              {simulated.map((a) => (
                <li key={a.id} className="rounded-[14px] border border-line p-3.5">
                  <p className={`text-md font-[670] ${AGENT_TEXT[a.identityColor] ?? 'text-ink'}`}>
                    {a.displayName}
                  </p>
                  <p className="mt-1 text-xs text-muted">{t('agentes.simulado.detalle')}</p>
                  <div className="mt-2">
                    <Pill variant={a.enabled ? 'good' : 'neutral'}>
                      {a.enabled ? t('agentes.estado.disponible') : t('agentes.estado.deshabilitado')}
                    </Pill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
