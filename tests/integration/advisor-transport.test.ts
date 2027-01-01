import { it, expect } from 'vitest';
import { tmpdir } from 'node:os';
import { buildChildEnv } from '../../src/modules/sentinel/public';
import { Failure, withCli } from '../../src/modules/nexus/infrastructure/advisor/transport';
import { askClaude } from '../../src/modules/nexus/infrastructure/advisor/claude';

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

// Cliente de prueba sin modelo, perfil ni acceso a las herramientas de Claude.
const syntheticClaude = `
  const lines=require('node:readline').createInterface({input:process.stdin});
  const send=x=>console.log(JSON.stringify(x));
  lines.on('line',line=>{
    const msg=JSON.parse(line);
    if(msg.type==='user'){
      send({type:'system',subtype:'init',session_id:'local',tools:[],mcp_servers:[],
        slash_commands:[],plugins:[],skills:[],permissionMode:'dontAsk'});
      if(process.argv[1]==='silencio')return;
      send({type:'control_request',request_id:'peticion',session_id:'local',
        request:{subtype:'can_use_tool',tool_name:'Read',tool_use_id:'ficticio',input:{file_path:'privado'}}});
    }else if(msg.type==='control_response'){
      send({type:'result',session_id:'local',subtype:'success',result:'tardio',is_error:false});
    }
  });
  setTimeout(()=>process.exit(1),10000).unref();
`;

it.each(['denegar', 'silencio'])(
  '[RF-NEXUS-015] [RF-SENTINEL-021] Claude no obtiene permisos ante rechazo o falta de respuesta (%s)',
  async (scenario) => {
    const ctrl = new AbortController();
    const profile = {
      cwd: tmpdir(),
      env: buildChildEnv({ base: process.env, tempDir: tmpdir() }),
      exe: process.execPath,
    };
    const sent: unknown[] = [];
    const operation = withCli(profile, ['-e', syntheticClaude, scenario], ctrl.signal, async (pipe) => {
      const send = pipe.send.bind(pipe);
      pipe.send = async (frame) => {
        sent.push(frame);
        await send(frame);
      };
      const read = pipe.read.bind(pipe);
      pipe.read = async () => {
        const frame = await read();
        if (scenario === 'silencio') ctrl.abort(new Failure('E-TIMEOUT'));
        return frame;
      };
      return askClaude(pipe, 'prueba');
    });
    await expect(operation).rejects.toMatchObject({
      code: scenario === 'silencio' ? 'E-TIMEOUT' : 'E-CONFIG',
    });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject(
      scenario === 'silencio'
        ? { type: 'control_request', request: { subtype: 'interrupt', cancel_queued: true } }
        : {
            type: 'control_response',
            response: { request_id: 'peticion', response: { behavior: 'deny', interrupt: true } },
          },
    );
    expect(JSON.stringify(sent)).not.toMatch(/privado|allow|updatedPermissions/);
  },
);
