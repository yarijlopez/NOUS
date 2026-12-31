import { describe, expect, it } from 'vitest';
import { compactSelection } from './compact-selection';

describe('[RF-TERMINAL-015] selección reducida para la vista previa', () => {
  it('resume mil líneas idénticas en una sola con un contador verificable', () => {
    const raw = Array<string>(1000).fill('Compilando…').join('\n');
    const result = compactSelection(raw);
    expect(result).toEqual({ text: 'Compilando… [líneas omitidas: 999]', omitted: 999 });
    expect(compactSelection(result.text)).toEqual({ text: result.text, omitted: 0 });
  });

  it('mantiene los diagnósticos, los límites de las tareas y la última barra de cada tramo', () => {
    const bar = '[##########] 100%';
    const first = '[##--------] 20%';
    const middle = '[######----] 60%';
    const error = 'ERROR [######----] 60% · EACCES';
    const raw = [first, middle, bar, error, first, middle, bar, '[##########] 100% · terminado'].join('\r\n');
    const summary = bar + ' [líneas omitidas: 2]';
    expect(compactSelection(raw)).toEqual({
      text: [summary, error, summary, '[##########] 100% · terminado'].join('\r\n'),
      omitted: 4,
    });
  });

  it('no confunde reinicios, etiquetas distintas ni cambios de anchura con un solo trabajo', () => {
    const raw = [
      '[======= ] 90%',
      '[===     ] 30%',
      '[=====] 80%',
      '[=====] 201%',
      'Progreso: [=====] 90%',
      'Progress: [=====] 95%',
      'Compilar [=====] 99%',
      'ERROR [=====] 100%',
    ].join('\n');
    expect(compactSelection(raw)).toEqual({ text: raw, omitted: 0 });
  });

  it('respeta símbolos de bloques, saltos CR y un último salto explícito', () => {
    const raw = 'Progreso: [█░░░] 25%\rProgreso: [██░░] 50%\rProgreso: [████] 100%\r';
    expect(compactSelection(raw)).toEqual({
      text: 'Progreso: [████] 100% [líneas omitidas: 2]\r',
      omitted: 2,
    });
  });

  it('[RF-TERMINAL-014] conserva marcadores de redacción aunque dos secretos se vean iguales', () => {
    const lines = [
      'clave=[REDACTADO:clave_valor]',
      '[REDACTADO:valor_conocido]',
      '[REDACTADO:personalizado:interno]',
    ];
    const raw = lines.map((s) => (s + '\n').repeat(12)).join('');
    expect(compactSelection(raw)).toEqual({ text: raw, omitted: 0 });
  });

  it('no inventa líneas omitidas al recibir contadores incluidos en la selección', () => {
    const raw = 'x [líneas omitidas: 100000]\nx [líneas omitidas: 100000]\nx [+999]\nx [+999]';
    expect(compactSelection(raw)).toEqual({ text: raw, omitted: 0 });
  });

  it('preserva registros distintos, espacios, mayúsculas y repeticiones separadas por un error', () => {
    const raw =
      'Operación pendiente\noperación pendiente\nOperación pendiente \nError 70\nOperación pendiente\nError 71';
    expect(compactSelection(raw)).toEqual({ text: raw, omitted: 0 });
  });

  it('evita añadir ruido cuando un contador no cabe', () => {
    for (const text of ['', '\n', 'a\na', 'ok\nok', '🙂\r\n🙂', '\n\n\n'])
      expect(compactSelection(text)).toEqual({ text, omitted: 0 });
    expect(compactSelection('ok\nok\nok\nok')).toEqual({ text: 'ok [+3]', omitted: 3 });
  });

  it('nunca amplía el texto y da el mismo resultado al validar una vista previa ya reducida', () => {
    const samples = [
      '',
      'x',
      '🐚',
      'esperando…',
      '[##--] 50%',
      '[####] 100%',
      '🚨 ERROR de lectura',
      'x [+1]',
      '[REDACTADO:clave_valor]',
    ];
    for (const a of samples)
      for (const b of samples) {
        const text = (a + '\r\n').repeat(18) + (b + '\r').repeat(5) + (a + '\n').repeat(9);
        const first = compactSelection(text);
        expect(first.text.length).toBeLessThanOrEqual(text.length);
        const size = (s: string) => new TextEncoder().encode(s).length;
        expect(size(first.text)).toBeLessThanOrEqual(size(text));
        expect(compactSelection(first.text)).toEqual({ text: first.text, omitted: 0 });
      }
  });
});
