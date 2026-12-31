import { useEffect, useRef, useState } from 'react';
import { ProviderLogin } from '../components/ProviderLogin';
import { ProviderQuota } from '../views/ProviderQuota';
import { quotaExpiry, useQuotaClock } from '../views/quota-expiry';
import type {
  AdvisorProvider,
  AdvisorStatus,
  Draft,
  Preview,
  Reply,
} from '../../../shared/contracts/ipc/consultations';
import { t } from '../i18n/es';
import type { NoteRef } from '../../../shared/contracts/ipc/notes';
import type { TaskPreset } from '../shell/TaskContext';
import { TaskNotePicker } from '../views/TaskNotePicker';
import { Glyph } from './Glyph';
import { Nucleo } from './Inicio';
import { Orbita } from './Orbita';
import { Comparison } from './Comparison';
import { agentName, hasPatch, tokenLabel } from './replies';

const options: Record<Draft['mode'], string> = {
  manual: 'Manual',
  automatico: 'Automático',
  comparar: 'Comparar',
  fusion: 'Fusión',
  revision_cruzada: 'Revisión cruzada',
  consejo: 'Consejo',
};
interface Props {
  projectId: string;
  full: boolean;
  show: boolean;
  close: () => void;
  attachment: { text: string } | undefined;
  setAttachment: (value: { text: string } | undefined) => void;
  sending: (value: boolean) => void;
  task?: { name: string; preset?: TaskPreset | undefined };
  reviewPatch: (text: string) => void;
  selection: () => string;
}
const ideas = [
  ['git', 'Revisar cambios', '¿Cómo reviso los cambios antes de hacer commit?'],
  ['play', 'Ejecutar pruebas', '¿Cómo identifico y ejecuto las pruebas del proyecto?'],
  ['alert', 'Diagnosticar un error', '¿Qué significa este error y cómo puedo corregirlo?'],
] as const;
function localTip(s: string) {
  if (/missing script|falta el script/i.test(s))
    return 'npm run muestra los scripts definidos en package.json. Comprueba el nombre antes de volver a intentarlo.';
  if (/git|commit|cambios/i.test(s))
    return 'git status muestra los archivos modificados. Usa git diff para revisar el contenido y git diff --cached para lo preparado.';
  if (/test|pruebas/i.test(s))
    return 'En un proyecto npm, revisa primero package.json. Si contiene un script test, puedes usar npm test.';
  if (/no se reconoce|command not found|not recognized/i.test(s))
    return 'Verifica el nombre del comando y su instalación. Get-Command en PowerShell muestra qué ejecutable se encuentra en PATH.';
  return '';
}
export function Assistant({
  projectId,
  full,
  show,
  close,
  attachment,
  setAttachment,
  selection,
  sending,
  reviewPatch,
  task,
}: Props) {
  const preset = task?.preset?.projectId === projectId ? task.preset : undefined;
  const [provider, setProvider] = useState<AdvisorProvider>(preset?.provider ?? 'codex');
  const [mode, setMode] = useState<Draft['mode']>(preset?.mode ?? 'manual');
  const [question, ask] = useState('');
  const [note, chooseNote] = useState<NoteRef>();
  const attached = !!attachment;
  const [budget, setBudget] = useState(preset?.budgetTokens ?? 16000);
  const [preview, review] = useState<Preview>();
  const [statuses, setStatuses] = useState<AdvisorStatus[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [reply, answer] = useState<Reply>();
  const [busy, work] = useState('');
  const [stopping, setStopping] = useState<AdvisorProvider[]>([]);
  const [finished, setFinished] = useState<AdvisorProvider[]>([]);
  const [error, report] = useState('');
  const body = useRef<HTMLElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const tick = useRef(0);
  const api = window.nous.consult;
  const fragment = attachment?.text ?? '';
  const color = provider === 'codex' ? 'codex' : 'claude';
  const reset = () => {
    tick.current++;
    setRefreshing(false);
    report('');
    review(undefined);
    answer(undefined);
    setStatuses([]);
    work('');
    requestAnimationFrame(() => input.current?.focus());
  };
  useEffect(() => {
    if (attachment && !busy) {
      reset();
      ask((q) => q || '¿Qué significa esta salida?');
    }
  }, [attachment]);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [preview, reply, show]);
  async function prepare() {
    if (busy || !question.trim()) return;
    if (attached && !fragment) {
      report('Selecciona primero texto de la terminal.');
      return;
    }
    if (fragment.length > 20000) {
      report('Reduce la selección a 20 000 caracteres.');
      return;
    }
    const generation = ++tick.current;
    work('Preparando la vista previa…');
    report('');
    setStatuses([]);
    try {
      const result = await api.preview({
        projectId,
        provider,
        mode,
        question,
        selection: fragment,
        ...(task && note ? { note } : {}),
        budgetTokens: budget,
      });
      if (generation !== tick.current) return;
      if (!result.ok) {
        report(result.error.message);
        return;
      }
      review(result.value);
      work('Comprobando los perfiles aislados…');
      const states = await Promise.all(result.value.providers.map((p) => api.status(projectId, p)));
      if (generation !== tick.current) return;
      const profiles: AdvisorStatus[] = [];
      for (const r of states) {
        if (r.ok) profiles.push(r.value);
        else report(r.error.message);
      }
      setStatuses(profiles);
    } catch {
      report('No se pudo comprobar la conexión.');
    } finally {
      if (generation === tick.current) work('');
    }
  }
  async function send(p: Preview) {
    let submitted = false;
    setStopping([]);
    setFinished([]);
    sending(true);
    work('Esperando confirmación…');
    report('');
    try {
      const authorization = await api.confirm(p);
      if (!authorization.ok) {
        report(authorization.error.message);
        return;
      }
      work('Consultando…');
      submitted = true;
      const result = await api.submit(p, authorization.value.token);
      if (result.ok) answer(result.value);
      else report(result.error.message);
    } catch {
      report('La consulta se interrumpió. Comprueba el historial antes de repetirla.');
    } finally {
      const generation = ++tick.current;
      sending(false);
      work('');
      if (submitted) {
        setRefreshing(true);
        const states = await Promise.allSettled(p.providers.map((id) => api.status(projectId, id)));
        if (generation === tick.current) {
          const fresh = states.flatMap((s) =>
            s.status === 'fulfilled' && s.value.ok ? [s.value.value] : [],
          );
          setStatuses(fresh);
          setRefreshing(false);
          if (fresh.length !== p.providers.length)
            report((e) => [e, t('cuota.fallo')].filter(Boolean).join(' '));
        }
      }
    }
  }
  async function cancel(provider?: AdvisorProvider) {
    const generation = tick.current;
    if (provider) setStopping((previous) => [...previous, provider]);
    try {
      const result = await api.cancel(projectId, provider);
      if (generation !== tick.current) return;
      if (!result.ok) {
        if (provider) setStopping((previous) => previous.filter((id) => id !== provider));
        report(result.error.message);
      } else if (!result.value) {
        if (provider) setFinished((previous) => [...previous, provider]);
        else report(t('comparar.finalizada'));
      } else if (!provider) report(t('comparar.cancelando'));
    } catch {
      if (generation === tick.current) {
        if (provider) setStopping((previous) => previous.filter((id) => id !== provider));
        report(t('comparar.sinConfirmar'));
      }
    }
  }
  const quotaNow = useQuotaClock(statuses.map((s) => s.quota));
  const needsRefresh = statuses.some((s) => s.available && quotaExpiry(s.quota, quotaNow).previous);
  if (!show) return null;
  const enabled =
    preview &&
    !refreshing &&
    !needsRefresh &&
    !preview.estimate.blocked &&
    statuses.length === preview.providers.length &&
    statuses.every((s) => s.available);
  const tip = preview && localTip(preview.question + ' ' + preview.selection);
  return (
    <section
      aria-label="Asistente de NOUS"
      ref={body}
      className={'asistente ' + color}
      id={task ? 'task-assistant' : 'asistente'}
    >
      <div className="ai-top">
        <Nucleo />
        <h2>
          {reply && mode === 'comparar'
            ? t('comparar.titulo')
            : task
              ? t('accion.nuevaTarea')
              : 'Asistente de NOUS'}
        </h2>
        {!preview ? (
          <div className="model" title="Elegir proveedor">
            <Glyph name={color} size={15} />
            {agentName(provider)}
            <Glyph name="down" size={13} />
            <select
              aria-label="Elegir agente de IA"
              value={provider}
              onChange={(e) => setProvider(e.target.value === 'codex' ? 'codex' : 'claude-code')}
              disabled={!!busy}
            >
              <option value="codex">Codex · OpenAI</option>
              <option value="claude-code">Claude Code · Anthropic</option>
            </select>
          </div>
        ) : (
          <button
            className="enlace nueva"
            disabled={!!busy}
            onClick={() => {
              reset();
              ask('');
              chooseNote(undefined);
              setAttachment(undefined);
            }}
          >
            <Glyph name="plus" size={14} />
            Nueva consulta
          </button>
        )}
        <button
          className="tool"
          title="Cerrar asistente"
          aria-label="Cerrar asistente"
          disabled={!!task && !!busy}
          onClick={close}
        >
          <Glyph name="close" size={15} />
        </button>
      </div>
      <div className="ai-body">
        {!preview && (
          <>
            {full && !question && (
              <div className="orbita">
                <Orbita agente={color} />
                <h3>¿Qué quieres hacer?</h3>
                <p>Pregunta por un comando o selecciona una parte de la salida para analizarla.</p>
              </div>
            )}
            {task && (
              <div className="intro">
                <strong>{t('tarea.contexto', { nombre: task.name })}</strong>
                {preset ? t('turno.nuevaPregunta') : t('tarea.entrada')}
              </div>
            )}
            {(task || question) && (
              <div className="config-consulta">
                <label>
                  Modo{' '}
                  <select
                    disabled={!!busy}
                    value={mode}
                    onChange={(e) => setMode(e.target.value as Draft['mode'])}
                  >
                    {Object.entries(options).map(([v, label]) => (
                      <option value={v} key={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Presupuesto en tokens{' '}
                  <input
                    type="number"
                    min={256}
                    max={256000}
                    disabled={!!busy}
                    value={budget || ''}
                    onChange={(e) => setBudget(Number(e.target.value))}
                  />
                </label>
                {task && (
                  <TaskNotePicker
                    projectId={projectId}
                    selected={note}
                    onChange={chooseNote}
                    disabled={!!busy}
                  />
                )}
                <p>
                  {mode === 'automatico' &&
                    'Se elegirá el agente preferido si está disponible o el otro agente verificado. '}
                  Solo texto. El consumo se comprueba antes y después de cada turno. Una llamada en curso
                  puede superar el presupuesto.
                </p>
              </div>
            )}
            <div className="question">
              <textarea
                ref={input}
                aria-label="Pregunta a NOUS"
                id={task ? 'task-question' : 'question'}
                disabled={!!busy}
                spellCheck={false}
                rows={2}
                maxLength={4000}
                value={question}
                onChange={(e) => ask(e.target.value)}
                placeholder={
                  task ? t('tarea.ejemplo') : full ? 'Pregunta a NOUS…' : '¿Qué quieres hacer en la terminal?'
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void prepare();
                  }
                }}
              />
              <div>
                {task ? (
                  <span>{t('tarea.salto')}</span>
                ) : (
                  <button
                    className={'attach' + (attached ? ' selected' : '')}
                    disabled={!!busy}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const text = selection();
                      if (attached) {
                        setAttachment(undefined);
                        report('');
                      } else if (text) {
                        setAttachment({ text });
                        report('');
                      } else report('Selecciona texto en la consola y pulsa Analizar selección.');
                    }}
                  >
                    <Glyph name={attached ? 'pin' : 'lock'} size={13} />
                    {attached ? 'Quitar selección' : 'Solo tu pregunta'}
                  </button>
                )}
                <button
                  className="revisar"
                  aria-label={t('tarea.revisar')}
                  title={t('tarea.revisar')}
                  disabled={!!busy || !question.trim() || budget < 256 || budget > 256000}
                  onClick={() => void prepare()}
                >
                  {task ? t('tarea.revisar') : <Glyph name="enviar" />}
                </button>
              </div>
            </div>
            {!task && !question && (
              <div className="ideas">
                {ideas.map(([icon, label, text]) => (
                  <button
                    key={icon}
                    onClick={() => {
                      ask(text);
                      input.current?.focus();
                    }}
                  >
                    <Glyph name={icon} size={14} />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {preview && (
          <div className="revision">
            <div className="historia">
              <strong>{reply ? 'Tu consulta' : 'Vista previa · ' + options[preview.mode]}</strong>
              <p className="preview-question">{preview.question}</p>
              {preview.note && (
                <>
                  <strong>
                    {t(`tarea.${preview.note.kind}`)} · {preview.note.title} · v{preview.note.version}
                  </strong>
                  <small>
                    {preview.note.validUntil
                      ? t('tarea.hasta', { fecha: preview.note.validUntil })
                      : t('tarea.sinFecha')}{' '}
                    {t('tarea.envioNota')}
                  </small>
                  <p className="preview-question">{preview.note.body}</p>
                </>
              )}
              {preview.selection && <pre>{preview.selection}</pre>}
              {preview.omittedLines > 0 && (
                <p>
                  Se omitieron {preview.omittedLines} líneas de repetición o progreso. El original sigue en la
                  consola.
                </p>
              )}
              {preview.redacted && (
                <p className="warn">Se filtraron datos sensibles o secuencias de control.</p>
              )}
              <small>
                {preview.providers.map(agentName).join(' + ')} · ≈ {preview.estimatedInput} tokens de texto
                por envío, sin instrucciones ni respuestas.{' '}
                {preview.calls === 1 ? t('tarea.unEnvio') : t('tarea.envios', { n: preview.calls })} · límite{' '}
                {preview.budgetTokens.toLocaleString('es-MX')}
              </small>
              <p>
                Plan base · ≈ {preview.estimate.base.toLocaleString('es-MX')} tokens con instrucciones y
                reserva de respuesta.{' '}
                {preview.estimate.remaining !== null &&
                  'Disponibles hoy · ' + preview.estimate.remaining.toLocaleString('es-MX') + ' tokens.'}
              </p>
              {preview.estimate.blocked ? (
                <p className="warn" role="alert">
                  {preview.estimate.blocked}
                </p>
              ) : (
                preview.estimate.warning && (
                  <p className="warn" role="status">
                    {preview.estimate.warning}
                  </p>
                )
              )}
              {preview.sharing && <p>Los participantes compartirán extractos de sus respuestas.</p>}
              {preview.mode === 'comparar' && <p>{t('comparar.paralelo')}</p>}
            </div>
            {!reply && (
              <>
                {!refreshing &&
                  statuses.map((s) => (
                    <div className="connection" key={s.provider} data-provider={s.provider}>
                      <b>
                        {agentName(s.provider)} {s.version}
                      </b>
                      <p>{s.detail}</p>
                      {s.authentication === 'correcta' && <ProviderQuota quota={s.quota} compact />}
                      <ProviderLogin
                        projectId={projectId}
                        profile={s}
                        disabled={!!busy}
                        onBusy={(active) => {
                          work(active ? t('perfiles.espera') : '');
                          sending(active);
                        }}
                        onError={report}
                        onResult={(state) =>
                          setStatuses((existing) =>
                            existing.map((p) => (p.provider === state.provider ? state : p)),
                          )
                        }
                      />
                    </div>
                  ))}
                {tip && !enabled && (
                  <div className="connection">
                    <b>Ayuda local · sin IA</b>
                    <p>{tip}</p>
                  </div>
                )}
                {busy === 'Consultando…' ? (
                  <div className="consult-actions flex-wrap">
                    {preview.mode === 'comparar' &&
                      preview.providers.map((id) => (
                        <button
                          key={id}
                          className="enlace"
                          type="button"
                          disabled={stopping.includes(id)}
                          onClick={() => void cancel(id)}
                        >
                          {t(
                            finished.includes(id)
                              ? 'comparar.agenteFinalizado'
                              : stopping.includes(id)
                                ? 'comparar.cancelandoAgente'
                                : 'comparar.cancelarAgente',
                            { agente: agentName(id) },
                          )}
                        </button>
                      ))}
                    <button className="ai-primary" type="button" onClick={() => void cancel()}>
                      {t('comparar.cancelar')}
                    </button>
                  </div>
                ) : (
                  <div className="consult-actions">
                    <button className="enlace" disabled={!!busy} onClick={reset}>
                      Editar
                    </button>
                    {needsRefresh ? (
                      <button
                        type="button"
                        className="ai-primary"
                        disabled={!!busy || refreshing}
                        onClick={() => void prepare()}
                      >
                        {t('cuota.recomprobar')}
                      </button>
                    ) : (
                      <button
                        className="ai-primary"
                        disabled={!!busy || !enabled}
                        onClick={() => void send(preview)}
                      >
                        Confirmar envío
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
            {reply && (
              <>
                {!refreshing &&
                  statuses.map((s) => (
                    <div className="connection" key={s.provider} data-provider={s.provider}>
                      <b>{agentName(s.provider)}</b>
                      {!s.quota && <p role="status">{s.detail || t('cuota.fallo')}</p>}
                      <ProviderQuota quota={s.quota} compact />
                    </div>
                  ))}
                {preview.mode === 'comparar' ? (
                  <Comparison steps={reply.steps} reviewPatch={reviewPatch} />
                ) : (
                  reply.steps.map((s, i) => (
                    <article className={'opinion ' + (s.provider === 'codex' ? 'codex' : 'claude')} key={i}>
                      <b>
                        {agentName(s.provider)} · {t(`turno.${s.phase}`)}
                      </b>
                      <p className="response-text">{s.text}</p>
                      {hasPatch(s.text) && (
                        <button type="button" className="ai-primary" onClick={() => reviewPatch(s.text)}>
                          {t('tarea.revisarParche')}
                        </button>
                      )}
                    </article>
                  ))
                )}
                <small role={reply.ok ? 'status' : 'alert'} className={reply.ok ? undefined : 'warn'}>
                  {reply.message} · {tokenLabel(reply)}
                </small>
              </>
            )}
          </div>
        )}
        {refreshing && (
          <p role="status" className="dim">
            {t('cuota.actualizando')}
          </p>
        )}
        {busy && (
          <p role="status" className="dim">
            {busy}
          </p>
        )}
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
