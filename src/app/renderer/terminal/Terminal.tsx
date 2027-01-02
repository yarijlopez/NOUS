import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProjectView } from '../../../shared/contracts/ipc/channels';
import type { ShellInfo, TerminalCatalog } from '../../../shared/contracts/ipc/terminal';
import { actions, useStore } from '../state/store';
import { requestGit } from '../state/git-info';
import { type Dock, Splitter } from './Dock';
import { Glyph } from './Glyph';
import { Atajos, Inicio, Nucleo, displayPath } from './Inicio';
import { Console, type Controls } from './Console';
import { Assistant } from './Assistant';
import './asistente.css';
import './modulo.css';
import './arctic.css';
import './bienvenida.css';
import './sesion.css';

type Layout = { first: number; second: number; axis: 'columns' | 'rows' };
interface Tab {
  key: number;
  shell: ShellInfo;
  title: string;
  draft: string;
  initial: string | null;
  ended: boolean;
  attachment?: { text: string } | undefined;
  sending?: boolean;
}
const tab = (shell: ShellInfo, key: number, number = 1): Tab => ({
  key,
  shell,
  title: (shell.id === 'powershell' ? 'PowerShell' : shell.label) + (number > 1 ? ' ' + number : ''),
  draft: '',
  initial: null,
  ended: false,
});
const glyph = (s: ShellInfo) => (s.id === 'git-bash' ? 'gitbash' : s.id === 'cmd' ? 'terminal' : 'shell');
function Tool({
  name,
  title,
  click,
  disabled = false,
  extra = '',
}: {
  name: string;
  title: string;
  click: () => void;
  disabled?: boolean;
  extra?: string;
}) {
  return (
    <button
      type="button"
      className={'tool ' + extra}
      disabled={disabled}
      aria-label={title}
      title={title}
      onClick={click}
    >
      <Glyph name={name} />
    </button>
  );
}
function Agents() {
  const log = useStore((s) => s.log);
  const run = useStore((s) => s.runs.find((r) => r.id === s.currentRunId));
  return (
    <div className="transcript monitor">
      <h2>Actividad de agentes · Solo lectura</h2>
      <p className="dim">
        {run
          ? (run.simulated ? 'Simulación' : 'Ejecución') + ' · ' + run.mode + ' · ' + run.state
          : 'Sin ejecuciones en este proyecto.'}
      </p>
      <p className="dim">Los proveedores de consulta no exponen procesos internos.</p>
      {run?.actions.includes('cancelar') && (
        <button className="empty-cta" onClick={() => void actions.runAction('cancelar')}>
          Cancelar ejecución
        </button>
      )}
      {log.map((line) => (
        <p className="activity" key={line.id}>
          <strong>{line.agent}</strong> · {line.phase} · {line.text}
        </p>
      ))}
    </div>
  );
}
function CloseDialog({ name, onClose, accept }: { name: string; onClose: () => void; accept: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="confirm close-session" onCancel={onClose}>
      <strong>¿Cerrar {name}?</strong>
      <p>Se detendrán la consola y todos sus procesos.</p>
      <div>
        <button onClick={onClose}>Volver</button>
        <button className="danger" onClick={accept}>
          Cerrar sesión
        </button>
      </div>
    </dialog>
  );
}
type Props = { review: (text: string) => void; dock: Dock; project: ProjectView | null };
export default function TerminalView({ dock, project, review }: Props) {
  const { full, visible, toggle } = dock;
  const version = useStore((s) => s.info?.appVersion ?? '');
  const [catalog, setCatalog] = useState<TerminalCatalog>();
  const missing = !catalog;
  // Solo cuenta si está disponible: durante una caída, cada fallo publica otra comprobación y no se dejaría de pedir.
  const checked = useStore((s) =>
    missing && s.status?.database.state === 'disponible' ? s.status.database.checkedAt : undefined,
  );
  const [problem, report] = useState('');
  const [branch, setBranch] = useState('Consultando Git…');
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [pair, split] = useState<Layout>();
  const [current, select] = useState(0);
  const [personal, setPersonal] = useState(true);
  const [chooser, choose] = useState(false);
  const [search, find] = useState(false);
  const [ai, showAI] = useState(window.innerWidth > 940);
  const [help, showHelp] = useState('');
  const [selected, highlight] = useState(false);
  const [closing, confirm] = useState<Tab>();
  const menu = useRef<HTMLDivElement>(null);
  const serial = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const controls = useRef(new Map<number, Controls>());
  const active = tabs.find((t) => t.key === current);
  const layout = full && personal && (pair?.first === current || pair?.second === current) ? pair : undefined;
  const preferred = catalog?.shells.find((s) => s.available);
  const projectId = project?.id;
  const root = project?.path ?? '';
  const pick = useCallback((key: number) => {
    split((pair) => (pair?.first === key || pair?.second === key ? pair : undefined));
    select(key);
    setPersonal(true);
    find(false);
    choose(false);
    showHelp('');
    highlight(false);
  }, []);
  // Mientras falte, se pide otra vez cuando una comprobación encuentra PostgreSQL: pudo fallar por una caída.
  useEffect(() => {
    if (!projectId || !missing) return;
    let live = true;
    void window.nous.terminal.catalog(projectId).then((r) => {
      if (!live) return;
      if (!r.ok) {
        report(r.error.message);
        return;
      }
      const catalog = r.value;
      setCatalog(catalog);
      report('');
      const first = catalog.shells.find((s) => s.available);
      if (!first) {
        report('No hay consolas disponibles.');
        return;
      }
      const bash = catalog.shells.find((s) => s.id === 'git-bash' && s.available && s.id !== first.id);
      const initial = [tab(first, ++serial.current)];
      if (bash) initial.push(tab(bash, ++serial.current));
      setTabs(initial);
      select(initial[0]?.key ?? 0);
    });
    return () => {
      live = false;
    };
  }, [projectId, missing, checked]);
  useEffect(() => {
    if (!projectId || !visible) return;
    return requestGit(projectId, (git) =>
      setBranch(
        git.kind === 'repositorio'
          ? (git.branch ?? 'HEAD separado')
          : git.kind === 'sin_repositorio'
            ? 'Sin Git'
            : 'Git no disponible',
      ),
    );
  }, [projectId, visible]);
  useEffect(() => {
    if (!chooser) return;
    const close = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) choose(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [chooser]);
  const hasSpace = tabs.length < 8;
  const add = (shell = preferred, axis?: Layout['axis']) => {
    if (!shell || !hasSpace) return;
    const key = ++serial.current;
    const used = tabs.filter((t) => t.shell.id === shell.id);
    let n = 1;
    while (used.some((t) => t.title === tab(shell, key, n).title)) n++;
    const next = tab(shell, key, n);
    if (axis) next.initial = '';
    setTabs((t) => [...t, next]);
    pick(key);
    if (axis) split({ first: current, second: key, axis });
    requestAnimationFrame(() => input.current?.focus());
  };
  const rearrange = (next?: Layout) => {
    split(next);
    controls.current.get(current)?.focus();
  };
  const remove = (t: Tab) => {
    const rest = tabs.filter((x) => x.key !== t.key);
    setTabs(rest);
    if (pair && (pair.first === t.key || pair.second === t.key)) {
      split(undefined);
      pick(pair.first === t.key ? pair.second : pair.first);
    } else if (current === t.key) pick(rest.at(-1)?.key ?? 0);
    confirm(undefined);
    if (t.key !== current) requestAnimationFrame(() => controls.current.get(current)?.focus());
  };
  const update = (key: number, data: Partial<Tab>) =>
    setTabs((t) => t.map((a) => (a.key === key ? { ...a, ...data } : a)));
  const insert = (value: string) => {
    if (!active) return;
    update(active.key, { draft: value });
    input.current?.focus();
  };
  const closeSearch = () => {
    find(false);
    controls.current.get(current)?.focus();
  };
  const ask = () => {
    const text = controls.current.get(current)?.selection() ?? '';
    if (text && !active?.sending) {
      update(current, { attachment: { text } });
      showAI(true);
    } else showAI((v) => !v);
  };
  useEffect(() => {
    if (!visible || !personal) return;
    const shortcut = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        choose(false);
        showHelp('');
        if (search) closeSearch();
        return;
      }
      if (!e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        ask();
      }
      if (e.key.toLowerCase() === 'f' && controls.current.has(current)) {
        e.preventDefault();
        if (search) closeSearch();
        else find(true);
      }
      if (e.key === 'Tab' && tabs.length > 1) {
        e.preventDefault();
        const n = tabs.findIndex((t) => t.key === current);
        pick(tabs[(n + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length]?.key ?? current);
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  const channels = (
    <div className="channels" role="group" aria-label="Tipo de sesión">
      <button aria-pressed={personal} onClick={() => setPersonal(true)}>
        <Glyph name="terminal" />
        Personal
      </button>
      <button
        aria-pressed={!personal}
        onClick={() => {
          setPersonal(false);
          choose(false);
          find(false);
        }}
      >
        <Glyph name="users" />
        Agentes
      </button>
    </div>
  );
  const start = (suffix: string) => {
    if (!active) return;
    const line = active.draft;
    if (line === '/ayuda' || line === '/skills') {
      showHelp(line);
      insert('');
      return;
    }
    showHelp('');
    update(active.key, { initial: line + suffix, draft: '' });
  };
  let welcome: ReactNode;
  if (!project) {
    welcome = (
      <div className="transcript choose-project">
        <h2>Elige un proyecto</h2>
        <p>La consola se abrirá en su carpeta.</p>
        <button className="empty-cta" onClick={() => actions.setView('proyectos')}>
          Ir a Proyectos
        </button>
      </div>
    );
  } else if (!active) {
    welcome = (
      <div className="transcript">
        {problem || (!catalog ? 'Buscando consolas…' : 'No hay sesiones abiertas.')}
        {preferred && (
          <button className="empty-cta" onClick={() => add()}>
            Abrir {preferred.label}
          </button>
        )}
      </div>
    );
  } else if (active.initial === null) {
    const prompt =
      (active.shell.id === 'cmd' ? '' : active.shell.id === 'git-bash' ? 'Bash ' : 'PS ') +
      displayPath(root) +
      (active.shell.id === 'git-bash' ? ' $ ' : '> ');
    welcome = (
      <div
        className="transcript"
        onClick={(e) => {
          if (e.currentTarget === e.target) input.current?.focus();
        }}
      >
        <Inicio
          shell={active.shell.label}
          root={root}
          branch={branch}
          version={version}
          skills={catalog?.skills ?? []}
          insertar={insertarLocal}
          modulo={full}
          compacta={!!help}
        />
        {help && (
          <div className="terminal-help">
            <button className="enlace" onClick={() => showHelp('')}>
              ← Volver al inicio
            </button>
            {help === '/skills' ? (
              <>
                <h3>Skills del proyecto</h3>
                {catalog?.skills.length ? (
                  catalog.skills.map((skill) => <p key={skill}>{skill}</p>)
                ) : (
                  <p>Sin Skills en .agents/skills.</p>
                )}
              </>
            ) : (
              <>
                <h3>Atajos de NOUS</h3>
                <p>Ctrl + J · Acoplar u ocultar la terminal</p>
                <p>Ctrl + I · Asistente de IA</p>
                <p>Ctrl + F · Buscar en la salida</p>
                <p>Ctrl + Tab · Cambiar de sesión</p>
                <p>/skills · Mostrar Skills locales</p>
                <p>
                  Pulsa Intro para abrir el intérprete. Dentro de la consola, los comandos los procesa tu
                  shell.
                </p>
              </>
            )}
          </div>
        )}
        <div className="input-line">
          <label className="path" htmlFor="cmd" title={root}>
            {prompt}
          </label>
          <span className="inputbox">
            <input
              ref={input}
              id="cmd"
              className="command"
              aria-label="Comando de terminal"
              value={active.draft}
              autoComplete="off"
              spellCheck={false}
              maxLength={8000}
              onChange={(e) => insert(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') {
                  e.preventDefault();
                  start(active.draft ? '\r' : '');
                }
                if (e.key === 'Tab' && active.draft && !e.shiftKey && !e.ctrlKey) {
                  e.preventDefault();
                  start('\t');
                }
                if (e.key === 'ArrowUp' && !active.draft) {
                  e.preventDefault();
                  start('\x1b[A');
                }
              }}
            />
            {!active.draft && (
              <>
                <span className="cursor" />
                <span className="hint">Escribe un comando</span>
              </>
            )}
          </span>
        </div>
        {!full && !help && <Atajos insertar={insertarLocal} />}
      </div>
    );
  }
  function insertarLocal(s: string) {
    if (s.startsWith('/')) showHelp(s);
    else insert(s);
  }
  return (
    <section id="terminal" aria-label="Terminal integrada de NOUS" hidden={!visible}>
      {!full && <Splitter dock={dock} />}
      {full && (
        <div className="module-head">
          <h1 tabIndex={-1} data-view-title>
            Terminal
          </h1>
          {channels}
          <button className="create-terminal" disabled={!preferred || !hasSpace} onClick={() => add()}>
            <Glyph name="plus" size={17} />
            Nueva sesión
          </button>
        </div>
      )}
      <div className="termbar">
        {!full && channels}
        <div className="session-area">
          {personal ? (
            <>
              <div className="tabstrip" role="tablist" aria-label="Sesiones personales">
                {tabs.map((t) => (
                  <div key={t.key} className="session-tab" data-active={current === t.key}>
                    <button
                      role="tab"
                      aria-selected={current === t.key}
                      onClick={() => {
                        pick(t.key);
                        controls.current.get(t.key)?.focus();
                      }}
                      title={t.shell.label + ' · ' + root}
                    >
                      <span className={glyph(t.shell)}>
                        <Glyph name={glyph(t.shell)} />
                      </span>
                      {t.title}
                      <span className="tab-project">· {project?.name}</span>
                    </button>
                    <Tool
                      name="close"
                      title={'Cerrar ' + t.title}
                      disabled={!!t.sending}
                      extra="closetab"
                      click={() => {
                        if (t.initial !== null && !t.ended) confirm(t);
                        else remove(t);
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="new" ref={menu}>
                <Tool
                  name="plus"
                  title="Nueva pestaña"
                  disabled={!preferred || !hasSpace}
                  click={() => add()}
                />
                <button
                  className="tool caret"
                  title="Elegir consola"
                  aria-label="Elegir consola"
                  aria-expanded={chooser}
                  disabled={!catalog || !hasSpace}
                  onClick={() => choose(!chooser)}
                >
                  <Glyph name="down" size={13} />
                </button>
                {chooser && (
                  <div className="chooser">
                    {catalog?.shells.map((s) => (
                      <div key={s.id}>
                        <button className="choice" disabled={!s.available} onClick={() => add(s)}>
                          <Glyph name={glyph(s)} />
                          {s.label}
                          {s.available ? '' : ' · No disponible'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <span className="only">
              <Glyph name="lock" />
              Solo lectura
            </span>
          )}
        </div>
        <div className="tools">
          {personal && active && (
            <>
              <button
                className="activar-ai"
                aria-label={selected ? 'Analizar selección' : 'Asistente de IA'}
                aria-expanded={ai}
                onMouseDown={(e) => e.preventDefault()}
                onClick={ask}
              >
                <Nucleo size={17} />
                <span>{selected ? 'Analizar selección' : 'Asistente IA'}</span>
              </button>
              {full &&
                active.initial !== null &&
                (layout ? (
                  <>
                    <Tool
                      name={layout.axis === 'columns' ? 'rows' : 'columns'}
                      title={layout.axis === 'columns' ? 'Apilar sesiones' : 'Poner sesiones en paralelo'}
                      click={() =>
                        rearrange({ ...layout, axis: layout.axis === 'columns' ? 'rows' : 'columns' })
                      }
                    />
                    <Tool name="single" title="Ver solo la sesión activa" click={() => rearrange()} />
                  </>
                ) : (
                  <>
                    <Tool
                      name="columns"
                      title="Dividir en columnas"
                      disabled={!hasSpace || active.ended}
                      click={() => add(active.shell, 'columns')}
                    />
                    <Tool
                      name="rows"
                      title="Dividir en filas"
                      disabled={!hasSpace || active.ended}
                      click={() => add(active.shell, 'rows')}
                    />
                  </>
                ))}
              <Tool
                name="find"
                title="Buscar en la salida"
                disabled={active.initial === null}
                click={() => (search ? closeSearch() : find(true))}
              />
              <Tool
                name="clear"
                title="Limpiar pantalla"
                click={() => {
                  if (active.initial === null) {
                    insert('');
                    showHelp('');
                  } else controls.current.get(current)?.clear();
                }}
              />
              {active.initial !== null && !active.ended && (
                <Tool
                  name="stop"
                  title="Interrumpir (Ctrl+C)"
                  click={() => controls.current.get(current)?.interrupt()}
                />
              )}
            </>
          )}
          {!full && (
            <>
              <span className="line" />
              <Tool name="full" title="Abrir módulo Terminal" click={() => actions.setView('terminal')} />
              <Tool name="down" title="Ocultar terminal" click={toggle} />
            </>
          )}
        </div>
      </div>
      <div className={'pane' + (personal && ai && project ? ' con-ia' : '')}>
        {search && (
          <div className="findbar">
            <input
              autoFocus
              aria-label="Buscar en la terminal"
              placeholder="Buscar en la salida"
              onKeyDown={(e) => {
                if (e.key === 'Enter') controls.current.get(current)?.find(e.currentTarget.value, e.shiftKey);
              }}
            />
            <Tool name="close" title="Cerrar búsqueda" click={closeSearch} />
          </div>
        )}
        {!personal ? <Agents /> : welcome}
        <div
          className="console-layout"
          data-layout={layout?.axis}
          hidden={!personal || active?.initial == null}
        >
          {project &&
            tabs.map(
              (t) =>
                t.initial !== null && (
                  <Console
                    key={t.key}
                    projectId={project.id}
                    shell={t.shell.id}
                    shellLabel={t.shell.label}
                    newTab={hasSpace ? () => add(t.shell) : undefined}
                    initial={t.initial}
                    full={full}
                    visible={
                      personal &&
                      visible &&
                      (current === t.key || layout?.first === t.key || layout?.second === t.key)
                    }
                    active={current === t.key}
                    caption={layout ? t.title : ''}
                    activate={() => {
                      if (current !== t.key) pick(t.key);
                    }}
                    controller={(c) => {
                      if (c) controls.current.set(t.key, c);
                      else controls.current.delete(t.key);
                    }}
                    select={(has) => {
                      if (t.key === current) highlight(has);
                    }}
                    ended={() => update(t.key, { ended: true })}
                  />
                ),
            )}
        </div>
        {project &&
          tabs.map((t) => (
            <Assistant
              key={'assistant-' + t.key}
              reviewPatch={review}
              projectId={project.id}
              full={full}
              show={personal && ai && current === t.key}
              close={() => showAI(false)}
              attachment={t.attachment}
              setAttachment={(value) => update(t.key, { attachment: value })}
              selection={() => controls.current.get(t.key)?.selection() ?? ''}
              sending={(value) => update(t.key, { sending: value })}
            />
          ))}
      </div>
      <div className="statusbar">
        <span className="scope">
          <Glyph name="lock" size={13} />
          {personal ? 'Sesión personal' : 'Solo lectura'}
        </span>
        <span className="directory" title={root}>
          <Glyph name="folder" size={14} />
          {displayPath(root)}
        </span>
        {project && (
          <span className="branch">
            <Glyph name="git" size={13} />
            {branch}
          </span>
        )}
        <span className="sim">
          <Glyph name="info" size={13} />
          {personal
            ? active?.ended
              ? 'Finalizada'
              : active?.initial != null
                ? 'ConPTY'
                : 'Local'
            : 'Agentes'}
        </span>
        <button className="shortcut" title="Acoplar u ocultar" onClick={toggle}>
          <kbd>Ctrl</kbd>
          <kbd>J</kbd>
        </button>
      </div>
      {closing && (
        <CloseDialog name={closing.title} onClose={() => confirm(undefined)} accept={() => remove(closing)} />
      )}
    </section>
  );
}
