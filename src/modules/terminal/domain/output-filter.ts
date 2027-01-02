// CT-T-03. Las cadenas OSC (título, hipervínculos, notificaciones, portapapeles),
// DCS, SOS, PM y APC no llegan a xterm. El estado abarca fragmentos y nunca acumula
// el contenido descartado. Se conservan CSI, colores y controles de cursor.
// De sus formas de 8 bits solo se retira el inicio: Windows PowerShell 5.1 las produce al leer UTF-8 («”», «═»)
// y nunca las cierra, así que descartar hasta el final dejaría la consola muda.
const ESC = '\x1b';
const BEL = '\x07';
const ST = '\x9c';
const START_7 = ']PX^_';
const START_8 = '\x9d\x90\x98\x9e\x9f';

export class OutputFilter {
  #escape = false;
  #discard = false;

  push(chunk: string): string {
    let output = '';
    let start = 0;
    for (let i = 0; i < chunk.length; i++) {
      const char = chunk.charAt(i);
      if (this.#discard) {
        if (
          char === ST ||
          char === BEL ||
          char === '\x18' ||
          char === '\x1a' ||
          (this.#escape && char === '\\')
        ) {
          this.#discard = false;
        }
        this.#escape = char === ESC;
        start = i + 1;
      } else if (char === ESC || START_8.includes(char)) {
        output += chunk.slice(start, i);
        this.#escape = char === ESC;
        start = i + 1;
      } else if (this.#escape) {
        if (char.charCodeAt(0) < 32 || char === '\x7f') {
          if (char === '\x18' || char === '\x1a') this.#escape = false;
          start = i + 1;
          continue;
        }
        this.#escape = false;
        if (START_7.includes(char)) {
          this.#discard = true;
          start = i + 1;
        } else output += ESC;
      } else if (char === BEL || char === ST) {
        output += chunk.slice(start, i);
        start = i + 1;
      }
    }
    return output + chunk.slice(start);
  }
}
