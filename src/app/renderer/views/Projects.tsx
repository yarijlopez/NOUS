// Proyectos (RF-STUDIO-003; RF-PROJ-001/002/003/006/016): registro con el diálogo nativo, selección del proyecto
// activo, estado de Git de solo lectura, renombrado y desregistro confirmado en main sin borrar archivos.
import { requestGit } from '../state/git-info';
import { useEffect, useState } from 'react';
import type { GitInfoView, ProjectView } from '../../../shared/contracts/ipc/channels';
import { Icon } from '../components/Icon';
import { EmptyState, Panel, Pill, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';
import { actions, useStore } from '../state/store';

/** Estado de Git de solo lectura: se lee al abrir la vista y de nuevo con cada `version` (bajo demanda), sin bloquear. */
function GitCell({ projectId, version }: { projectId: string; version: number }) {
  const [git, setGit] = useState<GitInfoView | null>(null);
  useEffect(() => {
    setGit(null);
    return requestGit(projectId, setGit);
  }, [projectId, version]);
  if (!git) return <span className="text-xs text-muted">{t('proyectos.git.leyendo')}</span>;
  if (git.kind === 'sin_repositorio') return <Pill>{t('proyectos.git.sinGit')}</Pill>;
  if (git.kind === 'no_disponible') return <Pill variant="waiting">{t('proyectos.git.noDisponible')}</Pill>;
  const variant = git.tree === 'limpio' ? 'good' : git.tree === 'conflictos' ? 'error' : 'waiting';
  const text =
    git.tree === 'limpio'
      ? t('proyectos.git.sinCambios')
      : git.tree === 'conflictos'
        ? t('proyectos.git.conflictos')
        : git.changedFiles === 1
          ? t('proyectos.git.unCambio')
          : t('proyectos.git.cambios', { n: git.changedFiles });
  return (
    <span className="flex flex-wrap items-center gap-1.5" data-testid="git-cell" data-tree={git.tree}>
      <span className="flex items-center gap-1 font-mono text-xs text-muted">
        <Icon name="git" size={13} />
        {git.branch ?? t('proyectos.git.headSeparado')}
      </span>
      <Pill variant={variant}>{text}</Pill>
      {git.worktrees > 1 ? <Pill>{t('proyectos.git.worktrees', { n: git.worktrees })}</Pill> : null}
      {git.remotes.length > 0 ? (
        <span
          className="text-xs text-muted"
          title={git.remotes.map((r) => `${r.name}: ${r.location}`).join('\n')}
        >
          {t(git.remotes.length > 1 ? 'proyectos.git.remotos' : 'proyectos.git.remoto', {
            n: git.remotes.length,
          })}
        </span>
      ) : null}
    </span>
  );
}

function Row({ project, active, gitVersion }: { project: ProjectView; active: boolean; gitVersion: number }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(project.name);
  const save = async () => {
    if (name.trim() && name !== project.name && !(await actions.renameProject(project.id, name))) return;
    setEditing(false);
  };
  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-1 py-3.5 last:border-0`}
      data-project={project.name}
      data-active={active}
    >
      <div className="min-w-0">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
            className="flex items-center gap-2"
          >
            <label className="sr-only" htmlFor={`name-${project.id}`}>
              {t('proyectos.nombre')}
            </label>
            <input
              id={`name-${project.id}`}
              value={name}
              maxLength={120}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setName(project.name), setEditing(false))}
              className="rounded-sm border border-line bg-panel px-2 py-1 text-md text-ink"
            />
            <button type="submit" className="rounded-control border border-line px-2.5 py-1 text-sm text-ink">
              {t('accion.guardar')}
            </button>
          </form>
        ) : (
          <p className="flex items-center gap-2 text-md font-[670] text-ink">
            {project.name}
            {active ? (
              <Pill variant="accent" icon="check">
                {t('proyectos.activo')}
              </Pill>
            ) : null}
          </p>
        )}
        <p className="mt-0.5 truncate font-mono text-xs text-muted" title={project.path}>
          {project.path}
        </p>
        <div className="mt-1.5">
          <GitCell projectId={project.id} version={gitVersion} />
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {!active ? (
          <button
            type="button"
            onClick={() => void actions.selectProject(project.id)}
            className="rounded-control border border-line px-3 py-2 text-sm font-[650] text-ink hover:bg-sub"
          >
            {t('proyectos.activar')}
          </button>
        ) : null}
        <button
          type="button"
          aria-label={t('proyectos.renombrarNombre', { nombre: project.name })}
          title={t('proyectos.renombrar')}
          onClick={() => setEditing(true)}
          className="grid size-[34px] place-items-center rounded-control border border-line text-muted hover:bg-sub"
        >
          <Icon name="edit" size={16} />
        </button>
        <button
          type="button"
          aria-label={t('proyectos.desregistrarNombre', { nombre: project.name })}
          title={t('proyectos.desregistrar')}
          onClick={() => void actions.unregisterProject(project.id)}
          className="grid size-[34px] place-items-center rounded-control border border-line text-muted hover:bg-sub"
        >
          <Icon name="trash" size={16} />
        </button>
      </div>
    </li>
  );
}

export function Projects() {
  const projects = useStore((s) => s.projects);
  const error = useStore((s) => s.projectsError);
  const busy = useStore((s) => s.busy);
  const [gitVersion, setGitVersion] = useState(0);
  const hasProjects = (projects?.projects.length ?? 0) > 0;
  return (
    <>
      <ViewHeader icon="folder" eyebrow={t('vista.projects')} title={t('vista.projects')}>
        {t('proyectos.descripcion')}
      </ViewHeader>
      <Panel
        title={t('proyectos.registrados')}
        actions={
          <span className="flex gap-2">
            <button
              type="button"
              disabled={!hasProjects}
              onClick={() => setGitVersion((v) => v + 1)}
              className="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-[650] text-ink hover:bg-sub disabled:opacity-55"
              data-testid="refresh-git"
            >
              <Icon name="reset" size={15} />
              {t('proyectos.actualizarGit')}
            </button>
            <button
              type="button"
              disabled={busy || error !== null}
              onClick={() => void actions.registerProject()}
              className="flex items-center gap-1.5 rounded-control border border-line bg-accent-soft px-3 py-2 text-sm font-[650] text-accent-ink disabled:opacity-55"
              data-testid="register-project"
            >
              <Icon name="plus" size={15} />
              {t('proyectos.registrar')}
            </button>
          </span>
        }
      >
        {error ? (
          <EmptyState icon="database" title={t('proyectos.noDisponibles')}>
            {error.message}
          </EmptyState>
        ) : !projects || projects.projects.length === 0 ? (
          <EmptyState icon="folder" title={t('proyectos.ninguno.titulo')}>
            {t('proyectos.ninguno.texto')}
          </EmptyState>
        ) : (
          <ul data-testid="project-list">
            {projects.projects.map((p) => (
              <Row
                key={p.id}
                project={p}
                active={p.id === projects.activeProjectId}
                gitVersion={gitVersion}
              />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
