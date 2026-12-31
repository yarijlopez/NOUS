// Shell de NOUS Studio (ARCHITECTURE §23.1; DESIGN_SYSTEM CMP-01 a CMP-03 y §6).
import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  type ComponentType,
  type LazyExoticComponent,
} from 'react';
import type { SystemStatus, ViewId } from '../../../shared/contracts/ipc/channels';
import { Icon, type IconName } from '../components/Icon';
import { Pill, Toast } from '../components/ui';
import { t, type MessageKey } from '../i18n/es';
import { actions, clearNotice, useStore } from '../state/store';
import { useAppliedPreferences, useEffectiveTheme } from './preferences';
import { RecoveryTaskContext, TaskContext, type TaskPreset } from './TaskContext';
import { ControlCenter } from '../views/ControlCenter';
import { Projects } from '../views/Projects';

import { useTerminalDock, TerminalToggle } from '../terminal/Dock';
const NewTask = lazy(() => import('../views/NewTask'));
const Terminal = lazy(() => import('../terminal/Terminal'));
const PatchReview = lazy(() => import('../views/PatchReview'));
function PatchDialog({ projectId, text, close }: { projectId: string; text: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="m-auto max-h-[90dvh] w-[min(94vw,950px)] overflow-y-auto rounded-primary border border-line bg-bg p-4 text-ink shadow-xl backdrop:bg-black/65"
      aria-label="Revisión de cambios"
      onCancel={close}
    >
      <Suspense fallback={<p role="status">{t('cargando')}</p>}>
        <PatchReview projectId={projectId} initialText={text} onClose={close} />
      </Suspense>
    </dialog>
  );
}
const EmptyView = () => null;

// El Centro de control y Proyectos se cargan primero; el resto, bajo demanda (§23.1).
const lazyView = (load: () => Promise<{ default: ComponentType }>): LazyExoticComponent<ComponentType> =>
  lazy(load);

interface ViewEntry {
  readonly id: ViewId;
  readonly icon: IconName;
  readonly label: MessageKey;
  readonly component: ComponentType;
}

const CONTROL: ViewEntry = { id: 'control', icon: 'grid', label: 'vista.control', component: ControlCenter };

const VIEWS: readonly ViewEntry[] = [
  CONTROL,
  { id: 'proyectos', icon: 'folder', label: 'vista.projects', component: Projects },
  { id: 'terminal', icon: 'terminal', label: 'vista.terminal', component: EmptyView },
  {
    id: 'agentes',
    icon: 'users',
    label: 'vista.agents',
    component: lazyView(() => import('../views/Agents')),
  },
  { id: 'flujos', icon: 'route', label: 'vista.flows', component: lazyView(() => import('../views/Flows')) },
  {
    id: 'skills',
    icon: 'layers',
    label: 'vista.skills',
    component: lazyView(() => import('../views/Skills')),
  },
  {
    id: 'historial',
    icon: 'clock',
    label: 'vista.history',
    component: lazyView(() => import('../views/History')),
  },
  {
    id: 'configuracion',
    icon: 'settings',
    label: 'vista.settings',
    component: lazyView(() => import('../views/Settings')),
  },
];

function SidebarProjects() {
  const projects = useStore((s) => s.projects);
  const error = useStore((s) => s.projectsError);
  if (error) return <p className="mt-2 text-md text-muted">{t('lateral.sinBase')}</p>;
  if (!projects || projects.projects.length === 0)
    return <p className="mt-2 text-md text-muted">{t('lateral.sinProyectos')}</p>;
  return (
    <ul className="mt-2 flex flex-col gap-0.5" data-testid="sidebar-projects">
      {projects.projects.slice(0, 8).map((p) => {
        const active = p.id === projects.activeProjectId;
        return (
          <li key={p.id}>
            <button
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => void actions.selectProject(p.id)}
              title={p.path}
              className={`flex w-full items-center gap-2 truncate rounded-md px-2 py-1.5 text-left text-md ${
                active ? 'font-[650] text-accent-ink' : 'text-muted hover:bg-sub'
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-1.5 shrink-0 rounded-full ${active ? 'bg-orbit' : 'bg-faint'}`}
              />
              <span className="truncate">{p.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Sidebar({ view, create }: { view: ViewId; create: (() => void) | undefined }) {
  const info = useStore((s) => s.info);
  return (
    <aside className="sticky top-0 z-10 flex h-dvh flex-col border-r border-line bg-side px-3.5 pb-[17px] pt-[25px] backdrop-blur-[26px]">
      <div className="flex items-center gap-2.5 px-2">
        <span className="grid size-9 place-items-center rounded-primary bg-accent-soft text-accent-ink">
          <Icon name="logo" size={20} />
        </span>
        <div>
          <div className="font-display text-brand font-bold tracking-[1.8px]">{t('marca.nombre')}</div>
          <small className="block text-xs leading-tight text-muted">{t('marca.lema')}</small>
        </div>
      </div>

      <button
        type="button"
        disabled={!create}
        onClick={create}
        title={create ? t('tarea.abrir') : t('tarea.proyecto')}
        className="mt-6 flex items-center justify-center gap-2 rounded-primary border border-[#b5e8ff80] bg-[linear-gradient(120deg,#dcf5ff,#94dfff_60%,#82cdeb)] px-4 py-2.5 text-base font-[650] text-button-ink disabled:opacity-55 shadow-[var(--shadow-primary)]"
      >
        <Icon name="plus" size={16} />
        {t('accion.nuevaTarea')}
      </button>

      <nav aria-label={t('navegacion.titulo')} className="mt-6">
        <ul className="flex flex-col gap-1">
          {VIEWS.map((v) => {
            const active = v.id === view;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  data-view={v.id}
                  onClick={() => actions.setView(v.id)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-[11px] text-md transition-[transform,background-color] duration-150 ease-[var(--ease-standard)] hover:translate-x-0.5 ${
                    active
                      ? 'bg-accent-soft font-[650] text-accent-ink shadow-[inset_2px_0_var(--color-orbit)]'
                      : 'text-muted hover:bg-sub'
                  }`}
                >
                  <Icon name={v.icon} />
                  {t(v.label)}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-6 min-h-0 px-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.45px] text-muted">
          {t('lateral.proyectos')}
        </h2>
        <SidebarProjects />
      </div>

      <footer className="mt-auto px-2.5 text-xs text-muted" data-testid="environment">
        {info ? t('lateral.pie', { entorno: info.environment, version: info.appVersion }) : t('cargando')}
      </footer>
    </aside>
  );
}

const DB_VARIANT: Record<SystemStatus['database']['state'], 'good' | 'waiting' | 'error'> = {
  disponible: 'good',
  no_disponible: 'error',
  sin_aprovisionar: 'waiting',
  bloqueada: 'error',
};
const DISK_VARIANT: Record<SystemStatus['storage']['state'], 'good' | 'waiting' | 'error' | 'neutral'> = {
  correcto: 'good',
  bajo: 'waiting',
  critico: 'error',
  desconocido: 'neutral',
};

/** Indicadores de M0: PostgreSQL y almacenamiento local (RF-STUDIO-011). Cada uno lleva icono y texto (A11Y-04). */
function StatusIndicators() {
  const status = useStore((s) => s.status);
  if (!status) return <Pill icon="database">{t('cargando')}</Pill>;
  const db = {
    variant: DB_VARIANT[status.database.state],
    text: t(`indicador.bd.${status.database.state}`),
  };
  const disk = {
    variant: DISK_VARIANT[status.storage.state],
    text: t(`indicador.disco.${status.storage.state}`),
  };
  return (
    <>
      <button
        type="button"
        onClick={() => actions.setView('configuracion')}
        title={status.database.detail ?? db.text}
        data-testid="indicator-db"
        className="inline-flex min-h-6 items-center rounded-full"
        data-state={status.database.state}
      >
        <Pill variant={db.variant} icon="database">
          {db.text}
        </Pill>
      </button>
      <button
        type="button"
        onClick={() => actions.setView('configuracion')}
        title={disk.text}
        data-testid="indicator-disk"
        className="inline-flex min-h-6 items-center rounded-full"
        data-state={status.storage.state}
      >
        <Pill variant={disk.variant} icon="disk">
          {disk.text}
        </Pill>
      </button>
    </>
  );
}

function Topbar({
  title,
  dock,
  review,
}: {
  title: string;
  review: () => void;
  dock: ReturnType<typeof useTerminalDock>;
}) {
  const tema = useStore((s) => s.prefs.tema);
  const project = useStore(
    (s) => s.projects?.projects.find((p) => p.id === s.projects?.activeProjectId) ?? null,
  );
  const dark = useEffectiveTheme() === 'dark';
  return (
    <header className="sticky top-0 z-[8] flex h-[57px] items-center gap-3 border-b border-line bg-side px-[26px] backdrop-blur-[24px]">
      <p className="text-md text-muted">
        {t('marca.nombre')} <span aria-hidden="true">/</span>{' '}
        <span className="font-[650] text-ink">{title}</span>
      </p>
      <div className="ml-auto flex items-center gap-2">
        <span data-testid="active-project">
          <Pill icon="folder" variant={project ? 'accent' : 'neutral'}>
            {project ? project.name : t('barra.sinProyecto')}
          </Pill>
        </span>
        <StatusIndicators />
        <TerminalToggle dock={dock} />
        <button
          type="button"
          disabled={!project}
          onClick={review}
          title={project ? 'Revisar una propuesta de cambios' : t('tarea.proyecto')}
          className="flex h-[34px] items-center gap-1.5 rounded-control border border-line px-2.5 text-sm text-ink hover:bg-sub disabled:opacity-60"
        >
          <Icon name="shield" size={16} />
          {t('barra.aprobaciones')}
        </button>
        <button
          type="button"
          data-testid="theme-toggle"
          aria-label={dark ? t('barra.temaClaro') : t('barra.temaOscuro')}
          title={dark ? t('barra.temaClaro') : t('barra.temaOscuro')}
          onClick={() => actions.setPref('tema', dark ? 'claro' : 'oscuro')}
          data-theme-preference={tema}
          className="grid size-[34px] place-items-center rounded-control border border-line text-ink hover:bg-sub"
        >
          <Icon name={dark ? 'sun' : 'moon'} />
        </button>
      </div>
    </header>
  );
}

export function AppShell() {
  useAppliedPreferences();
  const view = useStore((s) => s.prefs.vista);
  const notice = useStore((s) => s.notice);
  const active = VIEWS.find((v) => v.id === view) ?? CONTROL;
  const Active = active.component;
  const dock = useTerminalDock(view);
  const project = useStore(
    (s) => s.terminalProjects?.projects.find((p) => p.id === s.terminalProjects?.activeProjectId) ?? null,
  );
  const activeId = useStore((s) => s.projects?.activeProjectId);
  const [task, setTask] = useState<{ id: string; preset?: TaskPreset }>();
  const launch = activeId && project?.id === activeId ? () => setTask({ id: activeId }) : null;
  const prepareNew = (preset: TaskPreset) => {
    if (preset.projectId === activeId && activeId === project?.id) setTask({ id: activeId, preset });
  };
  const [patch, openPatch] = useState<{ id: string; text: string }>();
  const review = (text: string) => {
    if (activeId && activeId === project?.id) openPatch({ id: activeId, text });
  };
  useEffect(() => {
    openPatch(undefined);
    setTask(undefined);
  }, [activeId]);
  const [seen, markSeen] = useState(false);
  useEffect(() => {
    if (dock.visible) markSeen(true);
  }, [dock.visible]);
  const main = useRef<HTMLElement>(null);

  // Los indicadores se actualizan con los eventos que main publica en su intervalo de sondeo (RF-STUDIO-011).
  useEffect(() => void actions.init(), []);

  // Gestión del foco al cambiar de vista (RNF-ACC-002).
  useEffect(() => {
    const title = main.current?.querySelector<HTMLElement>('[data-view-title]');
    title?.focus({ preventScroll: true });
  }, [view]);

  return (
    <div className="grid h-full grid-cols-[228px_minmax(0,1fr)] max-[1250px]:grid-cols-[208px_minmax(0,1fr)]">
      <Sidebar view={active.id} create={launch ?? undefined} />
      <div
        className="studio"
        data-dock={dock.full ? 'full' : dock.visible ? 'on' : 'off'}
        style={
          { '--h-panel': dock.full || !dock.visible ? '0px' : dock.height + 'px' } as React.CSSProperties
        }
      >
        <Topbar title={t(active.label)} dock={dock} review={() => review('')} />
        <main data-page={view} ref={main} className="mx-auto w-full max-w-[1600px] flex-1 px-[26px] py-6">
          <Suspense fallback={<p className="text-md text-muted">{t('cargando')}</p>}>
            <div key={active.id} className="arctic-enter">
              <TaskContext.Provider value={launch}>
                <RecoveryTaskContext.Provider value={launch ? prepareNew : null}>
                  <Active />
                </RecoveryTaskContext.Provider>
              </TaskContext.Provider>
            </div>
          </Suspense>
        </main>
        {(seen || dock.visible) && (
          <Suspense fallback={null}>
            <Terminal review={review} dock={dock} key={project?.id ?? 'none'} project={project} />
          </Suspense>
        )}
      </div>
      {task && task.id === activeId && project && project.id === activeId && (
        <Suspense fallback={null}>
          <NewTask
            key={task.id}
            name={project.name}
            projectId={task.id}
            preset={task.preset}
            review={review}
            close={() => setTask(undefined)}
          />
        </Suspense>
      )}
      {patch && patch.id === activeId && (
        <PatchDialog projectId={patch.id} text={patch.text} close={() => openPatch(undefined)} />
      )}
      {notice ? <Toast notice={notice} onClose={clearNotice} /> : null}
    </div>
  );
}
