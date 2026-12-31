// Entrada y salida de las herramientas de línea de órdenes que se ejecutan dentro de Electron.
// Los secretos entran solo por stdin (nunca por argumentos ni variables de entorno) y el resultado sale como
// una única línea `NOUS-RESULT:<json>` en stdout, sin secretos salvo en `revelar-test` (ver credential-tool.ts).
import { readFileSync } from 'node:fs';
import { Socket } from 'node:net';

export const RESULT_PREFIX = 'NOUS-RESULT:';

/**
 * Lee stdin completo de forma síncrona. En el proceso principal de Electron en Windows, `process.stdin` no
 * entrega datos de una tubería, pero el descriptor 0 sí (comprobado en M0). El llamante siempre cierra stdin.
 */
export function readStdin(limit = 64 * 1024): string {
  const data = readFileSync(0);
  if (data.length > limit) throw new Error('Entrada demasiado grande');
  return data.toString('utf8');
}

/**
 * Comprobación positiva de que la salida estándar es una tubería hacia otro proceso. Node crea un `net.Socket` de tipo
 * «pipe» solo para una tubería; para un archivo o `NUL` crea un flujo de archivo, y para una consola un `tty`
 * (comprobado en M0 con Electron 45 en Windows). `_type` es interno de Node: si cambiara, la comprobación falla en
 * cerrado y `revelar-test` se niega (revisión GIT-07, hallazgo 7).
 */
export function stdoutIsPipe(out: NodeJS.WriteStream = process.stdout): boolean {
  return out instanceof Socket && !out.isTTY && (out as unknown as { _type?: unknown })._type === 'pipe';
}

export function writeResult(value: unknown): Promise<void> {
  return new Promise((resolve) => {
    process.stdout.write(`${RESULT_PREFIX}${JSON.stringify(value)}\n`, () => resolve());
  });
}
