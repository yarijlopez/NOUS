// RF-STUDIO-006. El catálogo local solo identifica carpetas con SKILL.md.
import { useEffect, useState } from 'react';
import type { ProjectView } from '../../../shared/contracts/ipc/channels';
import { Icon } from '../components/Icon';
import { EmptyState, Panel, Pill, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';
import { actions, useStore } from '../state/store';

const labels = {
  description: 'Consulta las Skills de desarrollo detectadas en el proyecto activo.',
  inventory: 'Skills del proyecto',
  readOnly: 'Solo lectura',
  refresh: 'Actualizar',
  retry: 'Reintentar',
  search: 'Buscar por nombre',
  match: 'Coincidencia del nombre',
  contains: 'Contiene',
  prefix: 'Empieza por',
  clear: 'Limpiar filtro',
  noMatches: 'Sin coincidencias',
  empty: 'No se detectaron Skills',
  hint: 'Comprueba que cada carpeta de .agents/skills contenga un archivo SKILL.md.',
  error: 'No se pudo consultar el inventario',
  disconnected: 'Se interrumpió la conexión con NOUS.',
  choose: 'Ir a Proyectos',
  location: 'Ubicación',
  count: (shown: number, total: number) => shown + ' de ' + total,
} as const;

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-control border border-line px-3 py-2 text-sm font-[650] text-accent-ink hover:bg-accent-soft disabled:opacity-55';
const fieldClass = 'min-w-0 rounded-control border border-line bg-panel px-3 py-2 text-md text-ink';

type Inventory =
  { state: 'loading' } | { state: 'failed'; message: string } | { state: 'loaded'; names: string[] };

function ProjectInventory({ project }: { project: ProjectView }) {
  const [catalog, setCatalog] = useState<Inventory>({ state: 'loading' });
  const [generation, reload] = useState(0);
  const [query, filter] = useState('');
  const [prefix, setPrefix] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await window.nous.terminal.catalog(project.id);
        if (!active) return;
        if (!result.ok) {
          setCatalog({ state: 'failed', message: result.error.message });
          return;
        }
        const names = [...result.value.skills].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
        setCatalog({ state: 'loaded', names });
      } catch {
        if (active) setCatalog({ state: 'failed', message: labels.disconnected });
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [project.id, generation]);

  const names = catalog.state === 'loaded' ? catalog.names : [];
  const needle = query.trim().toLowerCase();
  const visible = names.filter((name) =>
    prefix ? name.toLowerCase().startsWith(needle) : name.toLowerCase().includes(needle),
  );
  return (
    <Panel
      title={labels.inventory}
      actions={
        <div className="flex items-center gap-3">
          <Pill icon="lock">{labels.readOnly}</Pill>
          <button
            type="button"
            className={buttonClass}
            disabled={catalog.state === 'loading'}
            onClick={() => {
              setCatalog({ state: 'loading' });
              reload((n) => n + 1);
            }}
          >
            <Icon name="reset" size={15} />
            {catalog.state === 'failed' ? labels.retry : labels.refresh}
          </button>
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 text-md">
          <Icon name="folder" size={16} className="shrink-0 text-accent-ink" />
          <span className="truncate font-[650]" title={project.name}>
            {project.name}
          </span>
          <code className="shrink-0 text-sm text-muted">.agents/skills</code>
        </div>
        {names.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span role="status" className="mr-1 text-sm text-muted tabular-nums">
              {labels.count(visible.length, names.length)}
            </span>
            <select
              aria-label={labels.match}
              className={fieldClass}
              value={prefix ? 'prefix' : 'contains'}
              onChange={(e) => setPrefix(e.target.value === 'prefix')}
            >
              <option value="contains">{labels.contains}</option>
              <option value="prefix">{labels.prefix}</option>
            </select>
            <input
              type="search"
              className={fieldClass + ' w-52 placeholder:text-muted'}
              aria-label={labels.search}
              placeholder={labels.search}
              value={query}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => filter(e.target.value)}
            />
          </div>
        )}
      </div>
      {catalog.state === 'loading' ? (
        <p role="status" className="pt-5 text-md text-muted">
          {t('cargando')}
        </p>
      ) : catalog.state === 'failed' ? (
        <EmptyState icon="alert" title={labels.error}>
          <p role="alert">{catalog.message}</p>
        </EmptyState>
      ) : names.length === 0 ? (
        <EmptyState icon="layers" title={labels.empty}>
          {labels.hint}
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState icon="layers" title={labels.noMatches}>
          <button type="button" className={buttonClass + ' mt-2'} onClick={() => filter('')}>
            {labels.clear}
          </button>
        </EmptyState>
      ) : (
        <ul data-testid="skills-list" className="divide-y divide-line">
          {visible.map((name) => (
            <li
              key={name}
              className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 py-3.5 last:pb-0"
            >
              <span className="inline-flex min-w-0 items-center gap-2.5 text-md font-[650] text-ink">
                <Icon name="layers" size={16} className="shrink-0 text-accent-ink" />
                <span className="break-all">{name}</span>
              </span>
              <code className="break-all text-sm text-muted">
                <span className="sr-only">{labels.location} </span>
                .agents/skills/{name}/SKILL.md
              </code>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function Skills() {
  const projects = useStore((s) => s.projects);
  const error = useStore((s) => s.projectsError);
  const project = projects?.projects.find((p) => p.id === projects.activeProjectId);
  return (
    <>
      <ViewHeader icon="layers" eyebrow={t('vista.skills')} title={t('vista.skills')}>
        {labels.description}
      </ViewHeader>
      {project && !error ? (
        <ProjectInventory key={project.id} project={project} />
      ) : (
        <Panel title={labels.inventory}>
          {error ? (
            <EmptyState icon="database" title={t('proyectos.noDisponibles')}>
              <p role="alert">{error.message}</p>
              <button
                type="button"
                className={buttonClass + ' mt-3'}
                onClick={() => void actions.refreshProjects()}
              >
                {labels.retry}
              </button>
            </EmptyState>
          ) : !projects ? (
            <p role="status" className="text-md text-muted">
              {t('cargando')}
            </p>
          ) : (
            <EmptyState icon="folder" title={t('barra.sinProyecto')}>
              <p>{t('demo.motivo.sinProyecto')}</p>
              <button
                type="button"
                className={buttonClass + ' mt-3'}
                onClick={() => actions.setView('proyectos')}
              >
                {labels.choose}
              </button>
            </EmptyState>
          )}
        </Panel>
      )}
    </>
  );
}
