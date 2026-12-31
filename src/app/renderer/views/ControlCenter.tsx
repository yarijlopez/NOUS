// Centro de control (RF-STUDIO-002). En M0 las ejecuciones son demostraciones con agentes simulados, etiquetadas
// como simulación (RN-021); el estado mostrado procede siempre de main. La consulta de texto se abre en un diálogo independiente.
import { TaskContext } from '../shell/TaskContext';
import { requestGit } from '../state/git-info';
import { useContext, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import type { GitInfoView, ModeId, RunPhaseName, RunStateName } from '../../../shared/contracts/ipc/channels';
import { Icon } from '../components/Icon';
import { EmptyState, Panel, Pill, SimulationTag, ViewHeader } from '../components/ui';
import { t } from '../i18n/es';
import { NeuralMap, type NeuralMapAgent, type NeuralMapRun } from '../neural-map/NeuralMap';
import type { VisualPhase } from '../neural-map/engine';
import { useReducedMotion } from '../shell/preferences';
import { actions, useStore } from '../state/store';
import { MODES } from './modes';

const stateLabel = (s: RunStateName): string => t(`ejecucion.estado.${s}`);

const RUN_STATE_VARIANT: Record<RunStateName, 'good' | 'accent' | 'waiting' | 'error' | 'neutral'> = {
  borrador: 'neutral',
  en_cola: 'neutral',
  preparando_contexto: 'accent',
  en_ejecucion: 'accent',
  esperando_aprobacion: 'waiting',
  aplicando_cambios: 'accent',
  cancelando: 'waiting',
  interrumpida: 'waiting',
  completada: 'good',
  rechazada: 'neutral',
  cancelada: 'neutral',
  fallida: 'error',
};

const PHASES: ReadonlySet<string> = new Set<RunPhaseName>([
  'independiente',
  'intercambio',
  'revision',
  'sintesis',
  'resultado',
  'separacion',
  'finalizada',
]);
/** Texto de una fase; las desconocidas (eventos de actividad) se muestran tal cual llegan. */
const phaseLabel = (p: string): string => (PHASES.has(p) ? t(`fase.${p as RunPhaseName}`) : p);

const MODE_STEPS: Record<ModeId, readonly RunPhaseName[]> = {
  automatico: ['independiente'],
  manual: ['independiente'],
  comparar: ['independiente'],
  fusion: ['independiente', 'intercambio', 'sintesis'],
  revision_cruzada: ['independiente', 'revision'],
  consejo: ['independiente', 'intercambio', 'revision', 'sintesis'],
};

const MIN_PARTICIPANTS: Record<ModeId, number> = {
  automatico: 1,
  manual: 1,
  comparar: 2,
  fusion: 2,
  revision_cruzada: 2,
  consejo: 2,
};

const TERMINAL: ReadonlySet<RunStateName> = new Set(['completada', 'rechazada', 'cancelada', 'fallida']);

function shortPath(path: string): string {
  return path.length <= 48 ? path : `${path.slice(0, 18)}…${path.slice(-27)}`;
}

function GitSummary({ projectId }: { projectId: string }) {
  const [git, setGit] = useState<GitInfoView | null>(null);
  useEffect(() => {
    setGit(null);
    return requestGit(projectId, setGit);
  }, [projectId]);
  if (!git) return <p className="text-sm text-muted">{t('control.git.leyendo')}</p>;
  if (git.kind === 'sin_repositorio')
    return <p className="text-sm text-muted">{t('control.git.sinRepositorio')}</p>;
  if (git.kind === 'no_disponible')
    return (
      <p className="text-sm text-muted">
        {t('control.git.noDisponible', { motivo: git.reason.replace('_', ' ') })}
      </p>
    );
  const tree =
    git.tree === 'limpio'
      ? t('control.git.sinCambios')
      : git.tree === 'conflictos'
        ? t('control.git.conflictos')
        : git.changedFiles === 1
          ? t('proyectos.git.unCambio')
          : t('proyectos.git.cambios', { n: git.changedFiles });
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted" data-testid="git-summary">
      <Icon name="git" size={14} />
      <span className="font-mono">{git.branch ?? t('proyectos.git.headSeparado')}</span> · {tree}
    </p>
  );
}

function ActiveProject() {
  const projects = useStore((s) => s.projects);
  const error = useStore((s) => s.projectsError);
  const project = projects?.projects.find((p) => p.id === projects.activeProjectId) ?? null;
  if (error)
    return (
      <Panel title={t('control.proyectoActivo')}>
        <p className="text-md text-muted">{error.message}</p>
      </Panel>
    );
  return (
    <Panel
      title={t('control.proyectoActivo')}
      actions={
        project ? (
          <button
            type="button"
            className="text-sm font-[650] text-accent-ink hover:underline"
            onClick={() => actions.setView('proyectos')}
          >
            {t('control.cambiar')}
          </button>
        ) : null
      }
    >
      {project ? (
        <div data-testid="control-project">
          <p className="text-base font-[650] text-ink">{project.name}</p>
          <p className="mt-0.5 font-mono text-xs text-muted" title={project.path}>
            {shortPath(project.path)}
          </p>
          <div className="mt-2">
            <GitSummary key={project.id} projectId={project.id} />
          </div>
          <RecoveryNotice key={project.id} projectId={project.id} />
          <ProjectQuery />
        </div>
      ) : (
        <EmptyState icon="folder" title={t('barra.sinProyecto')}>
          <p>{t('control.sinProyecto.texto')}</p>
          <button
            type="button"
            onClick={() => void actions.registerProject()}
            className="mt-3 rounded-control border border-line bg-accent-soft px-3 py-2 text-sm font-[650] text-accent-ink"
          >
            {t('proyectos.registrar')}
          </button>
        </EmptyState>
      )}
    </Panel>
  );
}

function RecoveryNotice({ projectId }: { projectId: string }) {
  const [pending, report] = useState(false);
  useEffect(() => {
    let active = true;
    void window.nous.consult
      .history(projectId)
      .then((result) => {
        if (active && result.ok)
          report(
            result.value.some(({ lifecycle }) => lifecycle?.state === 'interrumpida' && !lifecycle.closedAt),
          );
      })
      .catch(() => {
        // El historial presenta el error y permite volver a consultar.
      });
    return () => {
      active = false;
    };
  }, [projectId]);
  if (!pending) return null;
  return (
    <div
      className="mt-3 flex flex-wrap items-center gap-2 rounded-control border border-line bg-sub px-3 py-2 text-sm"
      role="status"
    >
      <span>{t('turno.avisoRecuperacion')}</span>
      <button
        type="button"
        className="min-h-7 font-semibold text-accent-ink"
        onClick={() => actions.setView('historial')}
      >
        {t('turno.abrirHistorial')}
      </button>
    </div>
  );
}

function ProjectQuery() {
  const launch = useContext(TaskContext);
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <span className="text-sm text-muted">{t('tarea.leer')}</span>
      <button
        type="button"
        disabled={!launch}
        onClick={launch ?? undefined}
        className="min-h-8 rounded-control bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-ink disabled:opacity-60"
      >
        {t('tarea.preparar')}
      </button>
    </div>
  );
}

function Demo() {
  const agents = useStore((s) => s.agents);
  const projectId = useStore((s) => s.projects?.activeProjectId ?? null);
  const runs = useStore((s) => s.runs);
  const busy = useStore((s) => s.busy);
  const dbOk = useStore((s) => s.status?.database.state === 'disponible');
  const simulated = agents.filter((a) => a.simulated && a.enabled);
  const [mode, setMode] = useState<ModeId>('fusion');
  const [selected, setSelected] = useState<string[]>([]);
  const [synth, setSynth] = useState<string>('');
  useEffect(() => {
    if (selected.length === 0 && simulated.length > 0) setSelected(simulated.map((a) => a.slug));
  }, [simulated, selected.length]);
  const participants = selected.filter((s) => simulated.some((a) => a.slug === s));
  const synthesizer =
    mode === 'fusion' ? (participants.includes(synth) ? synth : (participants[0] ?? '')) : undefined;
  const active = runs.some((r) => !TERMINAL.has(r.state) && r.state !== 'interrumpida');
  const reason = !dbOk
    ? t('demo.motivo.sinBase')
    : !projectId
      ? t('demo.motivo.sinProyecto')
      : active
        ? t('demo.motivo.enCurso')
        : participants.length < MIN_PARTICIPANTS[mode]
          ? t('demo.motivo.participantes', { n: MIN_PARTICIPANTS[mode] })
          : null;
  const toggle = (slug: string) =>
    setSelected((s) => (s.includes(slug) ? s.filter((x) => x !== slug) : [...s, slug]));
  const onModeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = MODES.findIndex((m) => m.id === mode);
    const d =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!d) return;
    e.preventDefault();
    const next = MODES[(i + d + MODES.length) % MODES.length];
    if (!next) return;
    setMode(next.id);
    // El foco sigue a la selección (patrón radiogroup).
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-mode-option="${next.id}"]`)?.focus();
  };

  return (
    <Panel title={t('demo.titulo')} actions={<SimulationTag />}>
      <p className="text-md text-muted">{t('demo.descripcion')}</p>
      <div
        role="radiogroup"
        aria-label={t('demo.modo')}
        className="mt-4 grid grid-cols-3 gap-2 max-[1250px]:grid-cols-2"
        onKeyDown={onModeKey}
        data-testid="demo-modes"
      >
        {MODES.map((m) => {
          const on = m.id === mode;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-mode-option={m.id}
              onClick={() => setMode(m.id)}
              className={`flex items-center gap-2 rounded-[10px] border px-3 py-2.5 text-md ${
                on
                  ? 'border-orbit bg-accent-soft font-[650] text-accent-ink shadow-[inset_0_0_0_1px_var(--color-orbit)]'
                  : 'border-line bg-panel text-muted hover:bg-sub'
              }`}
            >
              <Icon name={m.icon} size={16} />
              {m.name}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted">{MODES.find((m) => m.id === mode)?.description}</p>
      <fieldset className="mt-4">
        <legend className="mb-2 text-sm text-muted">{t('demo.participantes')}</legend>
        <div className="flex flex-wrap gap-2" data-testid="demo-participants">
          {simulated.length === 0 ? <p className="text-md text-muted">{t('demo.sinAgentes')}</p> : null}
          {simulated.map((a) => (
            <label
              key={a.slug}
              className="flex cursor-pointer items-center gap-2 rounded-control border border-line px-3 py-2 text-md text-ink"
            >
              <input
                type="checkbox"
                checked={participants.includes(a.slug)}
                onChange={() => toggle(a.slug)}
                className="accent-[var(--color-accent)]"
              />
              {a.displayName}
            </label>
          ))}
        </div>
      </fieldset>
      {mode === 'fusion' ? (
        <label className="mt-3 flex items-center gap-2 text-sm text-muted">
          {t('demo.sintetizador')}
          <select
            value={synthesizer}
            onChange={(e) => setSynth(e.target.value)}
            className="rounded-sm border border-line bg-panel px-[9px] py-[7px] text-sm text-ink"
            data-testid="demo-synthesizer"
          >
            {participants.map((slug) => (
              <option key={slug} value={slug}>
                {simulated.find((a) => a.slug === slug)?.displayName ?? slug}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          disabled={reason !== null || busy}
          onClick={() => void actions.startDemo(mode, participants, synthesizer)}
          className="flex items-center gap-2 rounded-primary border border-[#b5e8ff80] bg-[linear-gradient(120deg,#dcf5ff,#94dfff_60%,#82cdeb)] px-4 py-2.5 text-base font-[650] text-button-ink shadow-[var(--shadow-primary)] disabled:opacity-55"
          data-testid="demo-start"
        >
          <Icon name="play" size={16} />
          {t('demo.iniciar')}
        </button>
        {reason ? <p className="text-sm text-muted">{reason}</p> : null}
      </div>
    </Panel>
  );
}

type StepStatus = 'pendiente' | 'en_curso' | 'completado' | 'cancelado';
const STEP_ICON: Record<StepStatus, 'clock' | 'play' | 'check' | 'close'> = {
  pendiente: 'clock',
  en_curso: 'play',
  completado: 'check',
  cancelado: 'close',
};

function CurrentRun() {
  const detail = useStore((s) => s.runDetail);
  const live = useStore((s) => (s.currentRunId ? s.live[s.currentRunId] : undefined));
  if (!detail)
    return (
      <Panel title={t('ejecucion.enCurso')}>
        <EmptyState icon="clock" title={t('ejecucion.ninguna.titulo')}>
          {t('ejecucion.ninguna.texto')}
        </EmptyState>
      </Panel>
    );
  const { run } = detail;
  const steps = MODE_STEPS[run.mode];
  const terminal = TERMINAL.has(run.state);
  const decided = run.state === 'esperando_aprobacion' || terminal || run.state === 'interrumpida';
  const currentIdx = live?.phase ? steps.indexOf(live.phase) : -1;
  const statusOf = (i: number): StepStatus => {
    if (
      decided &&
      (run.state === 'completada' || run.state === 'rechazada' || run.state === 'esperando_aprobacion')
    )
      return 'completado';
    if (run.state === 'cancelada' || run.state === 'interrumpida' || run.state === 'fallida')
      return i < currentIdx ? 'completado' : i === currentIdx ? 'cancelado' : 'pendiente';
    if (i < currentIdx) return 'completado';
    return i === currentIdx ? 'en_curso' : 'pendiente';
  };
  return (
    <Panel
      title={t('ejecucion.enCurso')}
      actions={
        <span className="flex items-center gap-2">
          {run.simulated ? <SimulationTag /> : null}
          <span data-testid="run-state" data-state={run.state}>
            <Pill variant={RUN_STATE_VARIANT[run.state]}>{stateLabel(run.state)}</Pill>
          </span>
        </span>
      }
    >
      <p className="text-sm text-muted">
        {t('ejecucion.resumen', {
          modo: MODES.find((m) => m.id === run.mode)?.name ?? run.mode,
          n: live?.participants.length ?? '—',
        })}
      </p>
      <ol className="mt-3 flex flex-col" data-testid="run-steps">
        {steps.map((phase, i) => {
          const st = statusOf(i);
          return (
            <li
              key={phase}
              className="grid min-h-[50px] grid-cols-[24px_1fr_auto] items-center gap-2 border-b border-line last:border-0"
              data-step={phase}
              data-status={st}
            >
              <Icon
                name={STEP_ICON[st]}
                size={16}
                className={
                  st === 'en_curso' ? 'text-accent-ink' : st === 'completado' ? 'text-success' : 'text-muted'
                }
              />
              <span className="text-md text-ink">{phaseLabel(phase)}</span>
              <span className="text-xs text-muted">{t(`paso.${st}`)}</span>
            </li>
          );
        })}
      </ol>
      {run.actions.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2" data-testid="run-actions">
          {run.actions.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => void actions.runAction(a)}
              className={`rounded-control border px-3 py-2 text-sm font-[650] ${
                a === 'aceptar'
                  ? 'border-accent bg-accent-soft text-accent-ink'
                  : 'border-line text-ink hover:bg-sub'
              }`}
            >
              {t(`ejecucion.accion.${a}`)}
            </button>
          ))}
        </div>
      ) : null}
    </Panel>
  );
}

function MapPanel() {
  const agents = useStore((s) => s.agents);
  const agentLive = useStore((s) => s.agentLive);
  const detail = useStore((s) => s.runDetail);
  const live = useStore((s) => (s.currentRunId ? s.live[s.currentRunId] : undefined));
  const reduced = useReducedMotion();
  const mapAgents: NeuralMapAgent[] = useMemo(
    () =>
      agents.map((a) => {
        const busy = agentLive[a.slug]?.busy ?? false;
        const status = !a.enabled ? 'no_disponible' : busy ? 'ocupado' : 'disponible';
        return {
          id: a.slug,
          name: a.displayName,
          colorToken: a.identityColor,
          status,
          statusLabel: a.simulated
            ? t('mapa.agente.simulado', { estado: t(`mapa.agente.${status}`) })
            : t(`mapa.agente.${status}`),
        };
      }),
    [agents, agentLive],
  );
  const run: NeuralMapRun | null = useMemo(() => {
    if (!detail || !live?.phase) return null;
    const ended = TERMINAL.has(detail.run.state);
    const phase: VisualPhase =
      ended || live.phase === 'resultado' || live.phase === 'finalizada' ? 'separacion' : live.phase;
    return {
      runId: detail.run.id,
      phase,
      participants: live.participants,
      mixMs: live.mixMs,
      separateMs: live.separateMs,
      awaitingApproval: detail.run.state === 'esperando_aprobacion',
    };
  }, [detail, live]);
  const mapPhaseLabel = run
    ? t('mapa.faseEstado', {
        fase: phaseLabel(live?.phase ?? 'independiente'),
        estado: detail ? stateLabel(detail.run.state) : '',
      })
    : t('mapa.sinEjecucion');
  return (
    <Panel
      title={t('mapa.titulo')}
      actions={<Pill icon="info">{t('mapa.agentes', { n: mapAgents.length })}</Pill>}
    >
      {mapAgents.length === 0 ? (
        <EmptyState icon="logo" title={t('mapa.vacio.titulo')}>
          {t('mapa.vacio.texto')}
        </EmptyState>
      ) : (
        <NeuralMap
          agents={mapAgents}
          run={run}
          simulated={mapAgents.length > 0 && agents.every((a) => a.simulated)}
          reducedMotion={reduced}
          phaseLabel={mapPhaseLabel}
        />
      )}
    </Panel>
  );
}

function Results() {
  const detail = useStore((s) => s.runDetail);
  const log = useStore((s) => s.log);
  const agents = useStore((s) => s.agents);
  const [tab, setTab] = useState<'resumen' | 'registro'>('resumen');
  if (!detail)
    return (
      <Panel title={t('resultados.titulo')}>
        <EmptyState icon="layers" title={t('resultados.vacio.titulo')}>
          {t('resultados.vacio.texto')}
        </EmptyState>
      </Panel>
    );
  const name = (slug: string) => agents.find((a) => a.slug === slug)?.displayName ?? slug;
  const tabs = [
    ['resumen', t('resultados.resumen')],
    ['registro', t('resultados.registro')],
  ] as const;
  return (
    <Panel title={t('resultados.titulo')} actions={detail.run.simulated ? <SimulationTag /> : null}>
      <div role="tablist" aria-label={t('resultados.titulo')} className="flex gap-4 border-b border-line">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
                setTab(tab === 'resumen' ? 'registro' : 'resumen');
            }}
            className={`-mb-px border-b-2 pb-2.5 pt-1 text-sm ${tab === id ? 'border-accent font-[650] text-accent-ink' : 'border-transparent text-muted'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'resumen' ? (
        <div role="tabpanel" id="panel-resumen" aria-labelledby="tab-resumen" className="pt-3">
          <ol className="flex flex-col gap-1.5 text-sm" data-testid="run-transitions">
            {detail.transitions.map((tr) => (
              <li key={tr.seq} className="flex justify-between gap-3">
                <span className="text-ink">{stateLabel(tr.to)}</span>
                <span className="font-mono text-xs text-muted">
                  {new Date(tr.at).toLocaleTimeString('es-ES')}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div
          role="tabpanel"
          id="panel-registro"
          aria-labelledby="tab-registro"
          className="max-h-64 overflow-auto pt-3"
        >
          {log.length === 0 ? (
            <p className="text-sm text-muted">{t('resultados.sinMensajes')}</p>
          ) : (
            <ul className="flex flex-col gap-1.5 text-sm">
              {log.map((l) => (
                <li key={l.id}>
                  <span className="font-[650] text-ink">{name(l.agent)}</span>{' '}
                  <span className="text-xs text-muted">({phaseLabel(l.phase)})</span>:{' '}
                  <span className="text-muted">{l.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

export function ControlCenter() {
  return (
    <>
      <ViewHeader icon="grid" eyebrow={t('vista.control')} title={t('vista.control')}>
        {t('control.descripcion')}
      </ViewHeader>
      <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-5 max-[1030px]:grid-cols-1">
        <div className="flex flex-col gap-5">
          <ActiveProject />
          <Demo />
          <CurrentRun />
        </div>
        <div className="flex flex-col gap-5">
          <MapPanel />
          <Results />
        </div>
      </div>
    </>
  );
}
