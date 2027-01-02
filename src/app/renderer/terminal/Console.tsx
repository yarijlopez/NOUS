import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import '@xterm/xterm/css/xterm.css';
import type { ShellId } from '../../../shared/contracts/ipc/terminal';
import { terminalDocument } from './xterm-document';
import { useEffectiveTheme } from '../shell/preferences';
import { Rotulo } from './Rotulo';

export interface Controls {
  clear(): void;
  focus(): void;
  find(text: string, back: boolean): void;
  selection(): string;
  interrupt(): void;
}
type Props = {
  projectId: string;
  shell: ShellId;
  initial: string;
  visible: boolean;
  full: boolean;
  active: boolean;
  caption: string;
  activate: () => void;
  controller: (value: Controls | null) => void;
  select: (selected: boolean) => void;
  ended: () => void;
  newTab: (() => void) | undefined;
  shellLabel: string;
};
function theme(dark: boolean) {
  // Transparente para que se vea el panel. xterm usa estos tonos, los más desfavorables de los que quedan detrás del
  // texto, para garantizar el contraste mínimo y para el texto invertido.
  const background = dark ? '#0c1522' : '#d7e8f2';
  return {
    background: background + '00',
    foreground: dark ? '#e6f2ff' : '#11283e',
    cursor: dark ? '#86d9ff' : '#065f91',
    cursorAccent: background,
    selectionBackground: dark ? '#27496a' : '#bce4ff',
    red: dark ? '#ff8598' : '#b62e48',
    green: dark ? '#52dfb0' : '#006242',
    yellow: dark ? '#f2cc7e' : '#895400',
    cyan: dark ? '#82d8ff' : '#026897',
    blue: dark ? '#96adff' : '#2653ae',
    magenta: dark ? '#beaaff' : '#6438a8',
    // Los vivos que xterm trae de serie son para fondo oscuro: en el tema claro apenas se veían.
    brightBlack: dark ? '#899cb3' : '#4d667a',
    brightRed: dark ? '#ff8598' : '#b62e48',
    brightGreen: dark ? '#8ae234' : '#006242',
    brightYellow: dark ? '#fce94f' : '#895400',
    brightCyan: dark ? '#34e2e2' : '#026897',
    brightBlue: dark ? '#729fcf' : '#2653ae',
    brightMagenta: dark ? '#ad7fa8' : '#6438a8',
  };
}
export function Console({
  projectId,
  shell,
  initial,
  visible,
  controller,
  select,
  ended,
  newTab,
  shellLabel,
  full,
  active,
  caption,
  activate,
}: Props) {
  const node = useRef<HTMLDivElement>(null);
  const terminal = useRef<Terminal | null>(null);
  const dark = useEffectiveTheme() === 'dark';
  const [status, setStatus] = useState('Abriendo la consola protegida…');
  const [finished, setFinished] = useState(false);
  const callbacks = useRef({ controller, select, ended });
  useLayoutEffect(() => {
    callbacks.current = { controller, select, ended };
  });
  useEffect(() => {
    const container = node.current;
    if (!container) return;
    const api = window.nous.terminal;
    const styles = terminalDocument();
    const term = new Terminal({
      fontFamily: '"JetBrains Mono Variable", Consolas, monospace',
      fontSize: 14,
      lineHeight: 1.27,
      scrollback: 10000,
      // Al redimensionar, ConPTY vuelve a pintar el área visible sin recuperar el historial.
      windowsPty: { backend: 'conpty' },
      reflowCursorLine: true,
      allowTransparency: true,
      theme: theme(document.documentElement.dataset.theme === 'dark'),
      // A11Y-03, también con los colores que elige cada programa.
      minimumContrastRatio: 4.5,
      documentOverride: styles.proxy,
      cursorBlink: false,
      linkHandler: { activate: () => undefined },
      allowProposedApi: false,
      screenReaderMode: false,
    });
    terminal.current = term;
    const fit = new FitAddon(),
      search = new SearchAddon();
    term.loadAddon(fit);
    term.loadAddon(search);
    term.open(container);
    styles.attach(term);
    let ended = false,
      closed = false,
      session = '',
      queued = initial,
      frame = 0;
    let unsubscribe: (() => void) | undefined;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (closed || !container.clientWidth || !container.clientHeight) return;
        fit.fit();
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    if (container.clientWidth && container.clientHeight) fit.fit();
    const input = (data: string) => {
      if (closed || ended) return;
      if (!session) {
        if (queued.length + data.length <= 16384) queued += data;
        return;
      }
      for (let i = 0; i < data.length; i += 16384)
        api.write(session, { type: 'input', data: data.slice(i, i + 16384) });
    };
    term.onResize(({ cols, rows }) => {
      if (session)
        api.write(session, { type: 'resize', cols: Math.min(cols, 500), rows: Math.min(rows, 250) });
    });
    term.onData(input);
    term.onSelectionChange(() => callbacks.current.select(term.hasSelection()));
    term.attachCustomKeyEventHandler((e) => {
      if (e.ctrlKey && ['f', 'i', 'j'].includes(e.key.toLowerCase())) return false;
      if (e.ctrlKey && e.key.toLowerCase() === 'c' && term.hasSelection()) return false;
      return true;
    });
    callbacks.current.controller({
      focus: () => term.focus(),
      clear: () => term.clear(),
      selection: () => term.getSelection(),
      find: (text, back) => {
        if (back) search.findPrevious(text);
        else search.findNext(text);
      },
      interrupt: () => input('\x03'),
    });
    function finish(label: string) {
      if (ended) return;
      ended = true;
      term.options.disableStdin = true;
      term.write('\x1b[?25l');
      setFinished(true);
      setStatus(label);
      callbacks.current.ended();
    }
    // StrictMode desmonta su primera instancia antes de iniciar recursos nativos.
    void document.fonts.ready
      .then(async () => {
        if (closed) return;
        if (container.clientHeight && container.clientWidth) fit.fit();
        const r = await api.open({
          projectId,
          shell,
          cols: Math.min(term.cols, 500),
          rows: Math.min(term.rows, 250),
        });
        if (closed) {
          if (r.ok) await api.close(r.value.id);
          return;
        }
        if (!r.ok) {
          finish(r.error.message);
          return;
        }
        session = r.value.id;
        setStatus('');
        unsubscribe = api.subscribe(session, (packet) => {
          if (closed || ended) return;
          if (packet.type === 'data')
            term.write(packet.data, () => {
              if (!closed && !ended) api.write(session, { type: 'ack', seq: packet.seq });
            });
          else if (packet.type === 'exit') finish('Sesión finalizada · código ' + packet.code);
          else if (packet.type === 'disconnected') finish('Se perdió la conexión con la consola.');
          else setStatus(packet.message);
        });
        api.write(session, {
          type: 'resize',
          cols: Math.min(term.cols, 500),
          rows: Math.min(term.rows, 250),
        });
        if (queued) input(queued);
        queued = '';
      })
      .catch(() => {
        if (!closed) finish('La consola no pudo conectarse. Cierra esta pestaña e inténtalo de nuevo.');
      });
    return () => {
      closed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      unsubscribe?.();
      if (session) void api.close(session);
      callbacks.current.controller(null);
      term.dispose();
      styles.dispose();
      terminal.current = null;
    };
  }, [initial, projectId, shell]);
  useEffect(() => {
    if (terminal.current) terminal.current.options.theme = theme(dark);
  }, [dark]);
  useEffect(() => {
    if (visible && active) terminal.current?.focus();
  }, [visible, full, active, caption]);
  return (
    <div
      className="transcript live-console"
      data-current={active}
      hidden={!visible}
      onFocusCapture={activate}
      onPointerDownCapture={activate}
      onClick={() => terminal.current?.focus()}
    >
      {caption && (
        <button className="console-caption" onClick={activate}>
          {caption}
        </button>
      )}
      <div className="saludo compacta">
        <Rotulo />
      </div>
      {status && (
        <div className="session-result">
          <p role="status" className={finished ? 'warn' : 'dim'}>
            {status}
          </p>
          {finished && newTab && (
            <button type="button" onClick={newTab}>
              Abrir {shellLabel} en otra pestaña
            </button>
          )}
          {finished && !newTab && <span className="dim">Cierra una pestaña para abrir otra sesión.</span>}
        </div>
      )}
      <div className="xterm-host" ref={node} />
    </div>
  );
}
