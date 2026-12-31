import { useEffect, useState } from 'react';
import type { ConsultationHistory } from '../../../shared/contracts/ipc/consultations';
import { EmptyState, Panel, Pill, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';
import { ConsultationUsage } from './ConsultationUsage';
import { ProjectNotes } from './ProjectNotes';
import { useStore } from '../state/store';

function Consultations({ projectId }: { projectId: string }) {
  const [items, setItems] = useState<ConsultationHistory>();
  const [error, report] = useState('');
  const [revision, reload] = useState(0);
  useEffect(() => {
    let alive = true;
    void window.nous.consult
      .history(projectId)
      .then((r) => {
        if (!alive) return;
        if (r.ok) {
          setItems(r.value);
          report('');
        } else report(r.error.message);
      })
      .catch(() => {
        if (alive) report(t('turno.error'));
      });
    return () => {
      alive = false;
    };
  }, [projectId, revision]);
  return (
    <Panel
      title="Consultas de IA"
      actions={
        <button className="min-h-7 text-sm text-accent-ink" onClick={() => reload((r) => r + 1)}>
          Actualizar
        </button>
      }
    >
      <p className="mb-3 text-md text-muted">
        Últimas 50 consultas de este proyecto. Se guardan los estados y el consumo. Las preguntas y la salida
        de la consola quedan fuera del historial.
      </p>
      {error ? (
        <p role="alert">{error}</p>
      ) : !items ? (
        <p>{t('cargando')}</p>
      ) : !items.length ? (
        <p>Aún no hay envíos.</p>
      ) : (
        items.map((item) => (
          <ConsultationUsage
            key={item.id}
            item={item}
            projectId={projectId}
            refresh={() => reload((r) => r + 1)}
          />
        ))
      )}
    </Panel>
  );
}
export default function History() {
  const projectId = useStore((s) => s.projects?.activeProjectId);
  const runs = useStore((s) => s.runs);
  return (
    <>
      <ViewHeader icon="clock" eyebrow={t('vista.history')} title={t('vista.history')}>
        Ejecuciones y consultas del proyecto activo.
      </ViewHeader>
      <div className="flex flex-col gap-5">
        {projectId && (
          <ProjectNotes key={'notes-' + projectId} projectId={projectId} api={window.nous.notes} />
        )}
        <Panel title={t('historial.ejecuciones')}>
          {runs.length ? (
            runs.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3 text-md">
                <time>{new Date(r.createdAt).toLocaleString('es')}</time>
                <b>{r.mode.replace('_', ' ')}</b>
                <span>{r.state.replaceAll('_', ' ')}</span>
                {r.simulated && <Pill>Simulación</Pill>}
              </div>
            ))
          ) : (
            <EmptyState icon="clock" title="Sin ejecuciones">
              {projectId
                ? 'Este proyecto todavía no tiene ejecuciones.'
                : 'Selecciona un proyecto para ver su historial.'}
            </EmptyState>
          )}
        </Panel>
        {projectId && <Consultations key={projectId} projectId={projectId} />}
      </div>
    </>
  );
}
