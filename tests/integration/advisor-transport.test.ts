import { it, expect } from 'vitest';
import { tmpdir } from 'node:os';
import { buildChildEnv } from '../../src/modules/sentinel/public';
import { withCli } from '../../src/modules/nexus/infrastructure/advisor/transport';

it('[RF-NEXUS-010] [RF-SENTINEL-021] la tubería lee el acuse durante la interrupción y descarta una respuesta tardía', async () => {
  const source = `
   const rl = require('node:readline').createInterface({input:process.stdin});
   rl.on('line', line => {
     if (JSON.parse(line).type === 'interrupt') {
       console.log(JSON.stringify({ack:true}));
       rl.close();
     }
   });
   console.log(JSON.stringify({ready:true}));
 `;
  const ctrl = new AbortController();
  const profile = {
    cwd: tmpdir(),
    env: buildChildEnv({ base: process.env, tempDir: tmpdir() }),
    exe: process.execPath,
  };
  let ack: unknown;
  const operation = withCli(profile, ['-e', source], ctrl.signal, async (pipe) => {
    await pipe.read();
    pipe.onCancel(() => pipe.send({ type: 'interrupt' }));
    const reading = pipe.read();
    ctrl.abort();
    ack = await reading;
    return 'resultado tardío';
  });
  await expect(operation).rejects.toMatchObject({ code: 'E-CANCELLED' });
  expect(ack).toEqual({ ack: true });
});
