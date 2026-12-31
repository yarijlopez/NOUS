// NeuralMap (ARCHITECTURE §23.4; DESIGN_SYSTEM §7 y §8). Todo llega por propiedades (MAP-12). El lienzo se crea una
// vez; los cambios de propiedades solo actualizan referencias y repintan. El bucle se suspende fuera de pantalla, con
// el documento oculto, en pausa y con movimiento reducido (PRF-01). Expone en atributos `data-*` la duración media
// de pintado y el nivel de detalle para la medición de BM-04.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Icon } from '../components/Icon';
import { t } from '../i18n/es';
import { AnimationLoop } from './animation-loop';
import { drawFrame, type LabelBox } from './canvas-renderer';
import {
  assignSphere,
  buildTopology,
  clampPitch,
  clampZoom,
  fusionAt,
  hitTest,
  IDLE_TIMELINE,
  INITIAL_VIEW,
  MAP_DEFAULTS,
  makeProjection,
  nextInspectable,
  positionPoints,
  retarget,
  smooth,
  type FusedEdge,
  type FusionTimeline,
  type Inspectable,
  type ViewState,
  type VisualPhase,
} from './engine';

export type MapAgentStatus = 'disponible' | 'ocupado' | 'no_disponible';

export interface NeuralMapAgent {
  readonly id: string;
  readonly name: string;
  readonly colorToken: string;
  readonly status: MapAgentStatus;
  readonly statusLabel: string;
}

export interface NeuralMapRun {
  readonly runId: string;
  readonly phase: VisualPhase;
  readonly participants: readonly string[];
  /** Duración de la mezcla y de la separación según la fase real (MAP-15, MAP-16). */
  readonly mixMs: number;
  readonly separateMs: number;
  readonly awaitingApproval: boolean;
}

export interface NeuralMapProps {
  readonly agents: readonly NeuralMapAgent[];
  readonly run: NeuralMapRun | null;
  readonly simulated: boolean;
  readonly reducedMotion: boolean;
  /** Texto de la fase actual para el equivalente accesible (MAP-17). */
  readonly phaseLabel: string;
}

export function NeuralMap({ agents, run, simulated, reducedMotion, phaseLabel }: NeuralMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [choice, setChoice] = useState<Inspectable | null>(null);

  const agentKey = agents.map((a) => `${a.id}|${a.name}|${a.colorToken}`).join(';');
  // La topología solo cambia si cambian los agentes (no con cada render ni con cada evento).
  const topo = useMemo(
    () => buildTopology(agents.map((a) => ({ id: a.id, name: a.name, colorToken: a.colorToken }))),
    [agentKey],
  );

  const state = useRef({
    view: { ...INITIAL_VIEW } as ViewState,
    clock: 0,
    orbitClock: 0,
    timeline: IDLE_TIMELINE as FusionTimeline,
    participants: new Set<number>(),
    participantKey: '',
    fused: [] as FusedEdge[],
    labels: [] as LabelBox[],
    w: 0,
    h: 0,
    lod: 0,
    frames: 0,
    avgMs: 0,
    visible: true,
    drag: null as null | { id: number; x: number; y: number; yaw: number; pitch: number; moved: boolean },
  });
  const scheduleRef = useRef<(() => void) | null>(null);
  const props = useRef({ agents, run, reducedMotion, paused, choice });
  props.current = { agents, run, reducedMotion, paused, choice };

  const still = reducedMotion || paused;

  const paint = useCallback(() => {
    const el = canvas.current;
    const s = state.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !s.w || !s.h) return;
    const p = props.current;
    const t0 = performance.now();
    const fusion = fusionAt(s.timeline, t0);
    if (fusion === 0 && s.timeline.target === 0 && !p.run) s.participants = new Set();
    const F = smooth(fusion);
    const pr = makeProjection(s.w, s.h, s.view, F, topo.centers);
    positionPoints(topo, pr, fusion, s.participants, s.clock, s.orbitClock);
    const runIds = new Set(p.run?.participants ?? []);
    const activity = topo.agents.map((a, g) => {
      const status = p.agents[g]?.status;
      if (status === 'no_disponible') return 0.24;
      if (p.run && !runIds.has(a.id)) return 0.24;
      return 1;
    });
    const busy = topo.agents.map((_, g) => p.agents[g]?.status === 'ocupado' && !p.reducedMotion);
    s.labels = drawFrame(ctx, {
      topo,
      w: s.w,
      h: s.h,
      clock: s.clock,
      fusion,
      F,
      separating: s.timeline.target === 0 && fusion > 0,
      participants: s.participants,
      activity,
      busy,
      phase: p.run?.phase ?? 'reposo',
      fused: s.fused,
      choice: p.choice,
      zoom: s.view.zoom,
      yaw: s.view.yaw,
      lod: s.lod,
    });
    // Nivel de detalle adaptable según el presupuesto por cuadro (DESIGN_SYSTEM §7.3; BM-04).
    const ms = performance.now() - t0;
    s.avgMs = s.frames === 0 ? ms : s.avgMs * 0.9 + ms * 0.1;
    s.frames++;
    const base = topo.agents.length > 6 ? 2 : topo.agents.length > 4 ? 1 : 0;
    if (s.frames % 30 === 0) {
      if (s.avgMs > 14 && s.lod < 3) s.lod++;
      else if (s.avgMs < 6 && s.lod > base) s.lod--;
      s.lod = Math.max(s.lod, base);
      el.dataset['frameMs'] = s.avgMs.toFixed(2);
      el.dataset['lod'] = String(s.lod);
    }
    // Solo si cambia: escribir un atributo en cada cuadro invalida estilos sin necesidad (OBS-M0-12).
    const shown = fusion.toFixed(3);
    if (el.dataset['fusion'] !== shown) el.dataset['fusion'] = shown;
  }, [topo]);

  // Fase real → línea temporal de la fusión y subconjunto que migra a la esfera.
  useEffect(() => {
    const s = state.current;
    const now = performance.now();
    if (run) {
      const ids = run.participants;
      const subset = topo.agents.map((a, i) => (ids.includes(a.id) ? i : -1)).filter((i) => i >= 0);
      const key = subset.join(',');
      if (run.phase === 'sintesis' && key !== s.participantKey) {
        s.fused = assignSphere(topo, subset);
        s.participantKey = key;
        s.participants = new Set(subset);
      }
      const target = run.phase === 'sintesis' ? 1 : 0;
      s.timeline = retarget(
        s.timeline,
        target,
        now,
        reducedMotion ? 0 : target === 1 ? run.mixMs : run.separateMs,
      );
    } else {
      s.timeline = retarget(s.timeline, 0, now, reducedMotion ? 0 : MAP_DEFAULTS.fusionDurationMs);
    }
    paint();
  }, [run, topo, reducedMotion, paint]);

  // Bucle de animación, visibilidad y tamaño.
  useEffect(() => {
    const el = canvas.current;
    const box = container.current;
    if (!el || !box) return;
    const s = state.current;
    const loop = new AnimationLoop((dt) => {
      s.clock += dt / 1000;
      s.orbitClock += (dt / 1000) * (1 - 0.65 * fusionAt(s.timeline, performance.now()));
      paint();
    }, MAP_DEFAULTS.frameIntervalMs);
    const schedule = () => {
      const run = s.visible && !document.hidden && !props.current.reducedMotion && !props.current.paused;
      if (run) loop.start();
      else loop.stop();
      el.dataset['running'] = String(loop.running);
      paint();
    };
    const resize = () => {
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) return;
      s.w = r.width;
      s.h = r.height;
      const dpr = Math.min(3, Math.max(1.5, window.devicePixelRatio || 1));
      el.width = Math.round(r.width * dpr);
      el.height = Math.round(r.height * dpr);
      el.getContext('2d')?.setTransform(el.width / r.width, 0, 0, el.height / r.height, 0, 0);
      paint();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    const io = new IntersectionObserver(([entry]) => {
      s.visible = entry?.isIntersecting ?? true;
      schedule();
    });
    io.observe(box);
    document.addEventListener('visibilitychange', schedule);
    scheduleRef.current = schedule;
    resize();
    schedule();
    return () => {
      scheduleRef.current = null;
      loop.stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [paint]);

  // Pausa y movimiento reducido arrancan o detienen el bucle sin recrear el lienzo.
  useEffect(() => scheduleRef.current?.(), [still]);

  useEffect(() => paint(), [choice, agents, paint]);

  const zoom = (factor: number) => {
    state.current.view.zoom = clampZoom(state.current.view.zoom * factor);
    paint();
  };
  const reset = () => {
    state.current.view = { ...INITIAL_VIEW };
    setChoice(null);
    paint();
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    const v = state.current.view;
    state.current.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: v.yaw,
      pitch: v.pitch,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = state.current.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    if (d.moved) {
      state.current.view.yaw = d.yaw + dx * 0.008;
      state.current.view.pitch = clampPitch(d.pitch + dy * 0.006);
      paint();
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = state.current.drag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const label = state.current.labels
        .filter((l) => x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h)
        .at(-1);
      setChoice(label?.p ?? hitTest(topo, x, y));
    }
    state.current.drag = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    const v = state.current.view;
    if (e.key === 'Escape') return setChoice(null);
    if (e.key.toLowerCase() === 'n') return setChoice((c) => nextInspectable(topo, c));
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') v.yaw += e.key === 'ArrowLeft' ? -0.13 : 0.13;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
      v.pitch = clampPitch(v.pitch + (e.key === 'ArrowUp' ? -0.11 : 0.11));
    else return;
    e.preventDefault();
    paint();
  };

  const inspected = choice
    ? choice.kind === 'core'
      ? { title: choice.title, info: choice.info, origin: null }
      : { title: choice.title, info: choice.info, origin: agents[choice.agent]?.name ?? null }
    : null;
  const toolButton =
    'grid h-[26px] w-[28px] place-items-center rounded-[7px] border border-map-line bg-map/80 text-map-ink hover:bg-map-line/60';
  const phase = run?.phase ?? 'reposo';

  return (
    <div className="relative">
      <div
        ref={container}
        className="relative h-[clamp(280px,28vw,420px)] overflow-hidden rounded-map border border-map-line bg-map"
        data-testid="neural-map"
        data-phase={phase}
      >
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label={t('mapa.descripcion', { n: agents.length })}
          aria-describedby="mapa-equivalente"
          className="absolute inset-0 size-full cursor-grab touch-none outline-none focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-focus"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onLostPointerCapture={() => (state.current.drag = null)}
          onKeyDown={onKeyDown}
        />
        <div className="absolute right-2.5 top-2.5 flex gap-1.5">
          <button
            type="button"
            className={toolButton}
            aria-label={t('mapa.alejar')}
            title={t('mapa.alejar')}
            onClick={() => zoom(1 / MAP_DEFAULTS.zoomStep)}
          >
            <Icon name="minus" size={14} />
          </button>
          <button
            type="button"
            className={toolButton}
            aria-label={t('mapa.acercar')}
            title={t('mapa.acercar')}
            onClick={() => zoom(MAP_DEFAULTS.zoomStep)}
          >
            <Icon name="plus" size={14} />
          </button>
          <button
            type="button"
            className={toolButton}
            aria-label={t('mapa.restablecer')}
            title={t('mapa.restablecer')}
            onClick={reset}
          >
            <Icon name="reset" size={14} />
          </button>
          {reducedMotion ? null : (
            <button
              type="button"
              className={toolButton}
              aria-label={paused ? t('mapa.reanudar') : t('mapa.pausar')}
              title={paused ? t('mapa.reanudar') : t('mapa.pausar')}
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
            >
              <Icon name={paused ? 'play' : 'pause'} size={14} />
            </button>
          )}
        </div>
        {simulated ? (
          <span
            className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-sm bg-map-line/70 px-[7px] py-1 text-xs font-semibold text-map-ink"
            data-testid="simulation-label"
          >
            <Icon name="info" size={12} />
            {t('estado.simulacion')}
          </span>
        ) : null}
        <p
          className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-sm bg-map/80 px-[7px] py-1 text-xs font-semibold text-map-ink"
          data-testid="map-status"
        >
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${run?.awaitingApproval ? 'bg-map-approval' : run ? 'bg-map-running shadow-[0_0_0_3px_var(--color-map-running-halo)]' : 'bg-map-muted'}`}
          />
          {run?.awaitingApproval ? t('mapa.aprobacionPendiente') : t(`mapa.fase.${phase}`)}
          {reducedMotion ? ` · ${t('mapa.movimientoReducido')}` : paused ? ` · ${t('mapa.enPausa')}` : ''}
        </p>
        {inspected ? (
          <div
            role="status"
            className="absolute bottom-2.5 right-2.5 flex max-w-[60%] items-start gap-2 rounded-[10px] border border-map-line bg-map/90 p-2.5 text-map-ink"
          >
            <div>
              <strong className="block text-md">{inspected.title}</strong>
              <small className="block text-xs text-map-muted">
                {inspected.origin ? `${t('mapa.redOrigen', { nombre: inspected.origin })} ` : ''}
                {inspected.info}
              </small>
            </div>
            <button
              type="button"
              aria-label={t('mapa.cerrarDetalle')}
              className={toolButton}
              onClick={() => setChoice(null)}
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        ) : null}
      </div>
      <div id="mapa-equivalente" className="sr-only">
        <p>{t('mapa.equivalente')}</p>
        <ul>
          {agents.map((a) => (
            <li key={a.id}>
              {a.name}: {a.statusLabel}
            </li>
          ))}
        </ul>
      </div>
      <p className="sr-only" aria-live="polite" data-testid="map-phase-live">
        {phaseLabel}
      </p>
    </div>
  );
}
