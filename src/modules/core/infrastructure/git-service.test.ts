// Interpretación de la salida de Git y anulación de filtros, sin ejecutar Git (la integración usa un repositorio real).
import { describe, expect, it } from 'vitest';
import { filterDrivers, neutralizeFilters, parseStatus, unsafeFilterName } from './git-service';

describe('parseStatus', () => {
  it('[RF-PROJ-003] un renombrado cuenta como una sola entrada y su ruta de origen no es otra', () => {
    // «R  nuevo\0origen\0»: el campo de origen podría empezar por letras que parecen un código de conflicto.
    const out = ['R  nuevo.txt', 'UU-no-es-conflicto.txt', ' M otro.txt', '?? suelto.txt', ''].join('\0');
    expect(parseStatus(out)).toEqual({ tree: 'modificado', changed: 3 });
  });

  it('[RF-PROJ-003] una copia también lleva su origen; un conflicto real se detecta', () => {
    expect(parseStatus(['C  copia.txt', 'original.txt', 'UU choque.txt', ''].join('\0'))).toEqual({
      tree: 'conflictos',
      changed: 2,
    });
    expect(parseStatus('')).toEqual({ tree: 'limpio', changed: 0 });
    // Renombrado en el árbol de trabajo (intención de añadir): su origen tampoco es otra entrada.
    expect(parseStatus([' R nuevo.txt', 'UU-origen.txt', ''].join('\0'))).toEqual({
      tree: 'modificado',
      changed: 1,
    });
  });
});

describe('filtros configurados', () => {
  it('[RF-PROJ-003] extrae los nombres de controlador, también con puntos o mayúsculas, y los anula todos', () => {
    // Salida de `git config -z --name-only --get-regexp`: claves exactas separadas por NUL.
    const list = [
      'filter.lfs.clean',
      'filter.lfs.process',
      'filter.mi.filtro.clean',
      'filter.Sonda.smudge',
      'filter.con espacio.clean',
      'FILTER.Mayus.clean',
      'filter.a\rb.clean',
      'filter.a\u2028b.smudge',
      'filter.a\u2029b.process',
      'filter.sinsubseccion',
      'core.filter.no.clean',
      '',
    ].join('\0');
    const names = filterDrivers(list);
    expect(names).toEqual([
      'lfs',
      'mi.filtro',
      'Sonda',
      'con espacio',
      'Mayus',
      'a\rb',
      'a\u2028b',
      'a\u2029b',
    ]);
    const args = neutralizeFilters(names);
    for (const n of names)
      for (const k of ['process=', 'clean=', 'smudge=', 'required=false'])
        expect(args).toContain(`filter.${n}.${k}`);
    expect(args.filter((a) => a === '-c')).toHaveLength(names.length * 4);
  });

  it('[RF-SENTINEL-022] los nombres que `-c` no puede anular con seguridad hacen fallar en cerrado', () => {
    for (const n of ['', 'a=b', 'a\rb', 'a\nb', 'a\u0085b', 'a\u2028b', 'a\u2029b', 'a\u0000b', 'a\uFFFDb'])
      expect(unsafeFilterName(n)).toBe(true);
    for (const n of ['lfs', 'mi.filtro', 'con espacio', 'ñandú', 'a-b_c'])
      expect(unsafeFilterName(n)).toBe(false);
  });
});
