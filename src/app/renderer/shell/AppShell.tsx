// Shell de NOUS Studio (ARCHITECTURE §23.1; DESIGN_SYSTEM CMP-01 a CMP-03 y §6).
import { lazy, Suspense, useEffect, useRef, type ComponentType, type LazyExoticComponent } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { Pill } from '../components/ui';
import { t, type MessageKey } from '../i18n/es';
import { uiStore, useUi, type ViewId } from '../state/ui-store';
import { useSystemInfo } from '../state/use-system-info';
import { useAppliedPreferences, useEffectiveTheme } from './preferences';
import { ControlCenter } from '../views/ControlCenter';
import { Projects } from '../views/Projects';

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
  { id: 'projects', icon: 'folder', label: 'vista.projects', component: Projects },
  {
    id: 'agents',
    icon: 'users',
    label: 'vista.agents',
    component: lazyView(() => import('../views/Agents')),
  },
  { id: 'flows', icon: 'route', label: 'vista.flows', component: lazyView(() => import('../views/Flows')) },
  {
    id: 'skills',
    icon: 'layers',
    label: 'vista.skills',
    component: lazyView(() => import('../views/Skills')),
  },
  {
    id: 'history',
    icon: 'clock',
    label: 'vista.history',
    component: lazyView(() => import('../views/History')),
  },
  {
    id: 'settings',
    icon: 'settings',
    label: 'vista.settings',
    component: lazyView(() => import('../views/Settings')),
  },
];

function Sidebar() {
  const view = useUi((s) => s.view);
  const info = useSystemInfo();
  return (
    <aside className="sticky top-0 z-10 flex h-dvh flex-col border-r border-line bg-side px-3.5 pb-[17px] pt-[25px] backdrop-blur-[26px]">
      <div className="flex items-center gap-2.5 px-2">
        <span className="grid size-9 place-items-center rounded-primary bg-accent-soft text-accent-ink">
          <Icon name="logo" size={20} />
        </span>
        <div>
          <div className="font-display text-brand font-bold tracking-[1.8px]">NOUS</div>
          <small className="block text-xs leading-tight text-muted">{t('marca.lema')}</small>
        </div>
      </div>

      <button
        type="button"
        disabled
        title={t('estado.disponibleEn', { entrega: 'M1' })}
        className="mt-6 flex items-center justify-center gap-2 rounded-primary border border-[#b5e8ff80] bg-[linear-gradient(120deg,#dcf5ff,#94dfff_60%,#82cdeb)] px-4 py-2.5 text-base font-[650] text-button-ink opacity-55 shadow-[var(--shadow-primary)]"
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
                  onClick={() => uiStore.set({ view: v.id })}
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

      <div className="mt-6 px-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.45px] text-faint">
          {t('lateral.proyectos')}
        </h2>
        <p className="mt-2 text-md text-muted">{t('lateral.sinProyectos')}</p>
      </div>

      <footer className="mt-auto px-2.5 text-xs text-muted" data-testid="environment">
        {info.status === 'listo'
          ? `${t('lateral.entorno')}: ${info.info.environment} · v${info.info.appVersion}`
          : info.status === 'error'
            ? `${t('lateral.entorno')}: ${info.code}`
            : t('cargando')}
      </footer>
    </aside>
  );
}

function Topbar({ title }: { title: string }) {
  const theme = useUi((s) => s.theme);
  const dark = useEffectiveTheme() === 'dark';
  return (
    <header className="sticky top-0 z-[8] flex h-[57px] items-center gap-3 border-b border-line bg-side px-[26px] backdrop-blur-[24px]">
      <p className="text-md text-muted">
        NOUS <span aria-hidden="true">/</span> <span className="font-[650] text-ink">{title}</span>
      </p>
      <div className="ml-auto flex items-center gap-2">
        <Pill icon="folder">{t('barra.sinProyecto')}</Pill>
        <Pill icon="monitor">{t('barra.recursos')}</Pill>
        <button
          type="button"
          disabled
          title={t('estado.disponibleEn', { entrega: 'M1' })}
          className="flex h-[34px] items-center gap-1.5 rounded-control border border-line px-2.5 text-sm text-muted opacity-60"
        >
          <Icon name="shield" size={16} />
          {t('barra.aprobaciones')}
        </button>
        <button
          type="button"
          data-testid="theme-toggle"
          aria-label={dark ? t('barra.temaClaro') : t('barra.temaOscuro')}
          title={dark ? t('barra.temaClaro') : t('barra.temaOscuro')}
          onClick={() => uiStore.set({ theme: dark ? 'light' : 'dark' })}
          data-theme-preference={theme}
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
  const view = useUi((s) => s.view);
  const active = VIEWS.find((v) => v.id === view) ?? CONTROL;
  const Active = active.component;
  const main = useRef<HTMLElement>(null);

  // Gestión del foco al cambiar de vista (RNF-ACC-002).
  useEffect(() => {
    const title = main.current?.querySelector<HTMLElement>('[data-view-title]');
    title?.focus({ preventScroll: true });
  }, [view]);

  return (
    <div className="grid h-full grid-cols-[228px_minmax(0,1fr)] max-[1250px]:grid-cols-[208px_minmax(0,1fr)]">
      <Sidebar />
      <div className="flex min-w-0 flex-col">
        <Topbar title={t(active.label)} />
        <main ref={main} className="mx-auto w-full max-w-[1600px] flex-1 px-[26px] py-6">
          <Suspense fallback={<p className="text-md text-muted">{t('cargando')}</p>}>
            <div key={view} className="arctic-enter">
              <Active />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
