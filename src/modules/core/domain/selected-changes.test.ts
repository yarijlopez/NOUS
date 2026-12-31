import { describe, expect, it } from 'vitest';
import { applySelectedChanges } from './selected-changes';

describe('Bloques elegidos frente a la base original', () => {
  const first = { oldStart: 1, oldCount: 1, newCount: 2, lines: ['-uno', '+a', '+b'] };
  const last = { oldStart: 3, oldCount: 1, newCount: 0, lines: ['-tres'] };
  it('[RF-PROJ-010] conserva el contexto al combinar adiciones y supresiones', () => {
    expect(applySelectedChanges('uno\ndos\ntres\n', [first, last])).toBe('a\nb\ndos\n');
    expect(applySelectedChanges('uno\r\ndos\r\ntres\r\n', [last])).toBe('uno\r\ndos\r\n');
    expect(applySelectedChanges('tres\n', [{ ...last, oldStart: 1 }])).toBe('');
  });
  it('[RF-PROJ-014] rechaza una base distinta, bloques solapados y finales ambiguos', () => {
    expect(applySelectedChanges('otro\n', [first])).toBeNull();
    expect(applySelectedChanges('uno\n', [first, first])).toBeNull();
    expect(applySelectedChanges('uno\r\ndos\n', [first])).toBeNull();
    expect(applySelectedChanges('uno\n', [{ ...first, newCount: 3 }])).toBeNull();
  });
});
