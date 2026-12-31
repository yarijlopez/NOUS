import { useCallback, useEffect, useRef, useState } from 'react';
import type { ViewId } from '../../../shared/contracts/ipc/channels';
import { actions } from '../state/store';
import { Glyph } from './Glyph';

export function useTerminalDock(view: ViewId) {
  const previous = useRef<ViewId>('control');
  const [panel, setPanel] = useState(false);
  const [height, setHeight] = useState(316);
  const full = view === 'terminal';
  const visible = full || panel;
  const resize = useCallback(
    (px: number) => setHeight(Math.max(174, Math.min(px, window.innerHeight - 187))),
    [],
  );
  useEffect(() => {
    if (view !== 'terminal') previous.current = view;
    else setPanel(false);
  }, [view]);
  const toggle = useCallback(() => {
    if (full) {
      actions.setView(previous.current);
      setPanel(true);
    } else setPanel((p) => !p);
  }, [full]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'j') return;
      event.preventDefault();
      toggle();
    };
    const onResize = () => resize(height);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    onResize();
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [height, resize, toggle]);
  return { visible, full, toggle, height, resize };
}
export type Dock = ReturnType<typeof useTerminalDock>;

export function TerminalToggle({ dock }: { dock: Dock }) {
  const title = dock.full ? 'Acoplar abajo' : dock.visible ? 'Ocultar terminal' : 'Mostrar terminal';
  return (
    <button
      id="dock-toggle"
      title={title + ' (Ctrl + J)'}
      aria-label={title}
      aria-keyshortcuts="Control+j"
      aria-expanded={dock.visible}
      aria-pressed={dock.visible}
      onClick={dock.toggle}
    >
      <Glyph name={dock.full ? 'acoplar' : 'terminal'} size={17} />
      <span>{dock.full ? 'Acoplar abajo' : 'Terminal'}</span>
    </button>
  );
}
export function Splitter({ dock }: { dock: Dock }) {
  return (
    <div
      role="separator"
      className="grip"
      aria-orientation="horizontal"
      tabIndex={0}
      aria-valuemin={174}
      aria-valuemax={window.innerHeight - 187}
      aria-valuenow={dock.height}
      aria-label="Altura de la terminal"
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          dock.resize(dock.height + (e.key === 'ArrowUp' ? 24 : -24));
        }
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) dock.resize(window.innerHeight - e.clientY);
      }}
      onDoubleClick={() => dock.resize(316)}
    />
  );
}
