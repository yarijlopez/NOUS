import { expect, it } from 'vitest';
import { ProjectGate } from './project-gate';

it('[RF-STUDIO-009] una selección espera el inicio pendiente incluso si este falla', async () => {
  const gate = new ProjectGate();
  const start = Promise.withResolvers<boolean>();
  const seen: string[] = [];
  const starting = gate.run(async () => {
    seen.push('inicio');
    await start.promise;
    throw new Error('fallo');
  });
  const selecting = gate.run(async () => {
    seen.push('selección');
  });
  await Promise.resolve();
  expect(seen).toEqual(['inicio']);
  start.resolve(true);
  await expect(starting).rejects.toThrow('fallo');
  await selecting;
  expect(seen).toEqual(['inicio', 'selección']);
});
