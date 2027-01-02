import type { Terminal } from '@xterm/xterm';

/** Parte interna de xterm 6.0.0 que `attach` necesita; terminal-contrast.spec.ts avisa si cambia. */
interface Internals {
  _core?: { _renderService?: { _renderer?: { value?: { _rowFactory?: { _document: Document } } } } };
}

// xterm 6 genera hojas para el tamaño de las celdas, colores y barra de desplazamiento.
// documentOverride solo afecta a esta consola. Conservamos style-src 'self' y no
// cambiamos el prototipo de Document ni los elementos de la aplicación.
export function terminalDocument() {
  const sheets = new Set<CSSStyleSheet>();
  function install(style: HTMLStyleElement) {
    const sheet = new CSSStyleSheet();
    sheets.add(sheet);
    document.adoptedStyleSheets.push(sheet);
    Object.defineProperty(style, 'textContent', { set: (css: string) => sheet.replaceSync(css) });
    style.remove = () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
      sheets.delete(sheet);
    };
  }
  function create(tag: string, options?: ElementCreationOptions) {
    const element = document.createElement(tag, options);
    if (tag === 'div') {
      // El viewport usa mainDocument, el resto usa documentOverride. Los tres
      // estilos se insertan en el mismo xterm-screen antes de recibir su contenido.
      element.appendChild = <T extends Node>(child: T) => {
        if (child instanceof HTMLStyleElement && element.classList.contains('xterm-screen')) {
          install(child);
          return child;
        }
        return Node.prototype.appendChild.call(element, child) as T;
      };
    } else if (tag === 'span') {
      // El renderer DOM usa setAttribute para los colores de 24 bits y los que ajusta por contraste.
      element.setAttribute = (key, value) => {
        if (key !== 'style') {
          Element.prototype.setAttribute.call(element, key, value);
          return;
        }
        for (const rule of value.split(';')) {
          const [name, color] = rule.split(':');
          if ((name === 'color' || name === 'background-color') && color && /^#[a-f0-9]{6}$/i.test(color))
            element.style.setProperty(name, color);
        }
      };
    }
    return element;
  }
  const proxy = new Proxy(document, {
    get(target, key) {
      if (key === 'createElement') return create;
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  return {
    proxy,
    /** xterm crea las letras con el documento global: sin esto, la CSP bloquea sus colores. */
    attach(term: Terminal) {
      const rows = (term as unknown as Internals)._core?._renderService?._renderer?.value?._rowFactory;
      if (rows) rows._document = proxy;
    },
    dispose() {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => !sheets.has(sheet));
      sheets.clear();
    },
  };
}
