import { expect, it, vi } from 'vitest';
import { PACKET_CHARS, type TerminalOutput } from '../../../shared/contracts/terminal/protocol';
import { OutputFlow } from './output-flow';

function channel() {
  const send = vi.fn<(packet: TerminalOutput) => void>();
  const pause = vi.fn();
  const resume = vi.fn();
  const flow = new OutputFlow({ send, pause, resume });
  return { flow, send, pause, resume };
}

it('[RNF-PERF-005] respeta créditos, ignora ACK inesperados y reanuda por marca baja', () => {
  const { flow, send, pause, resume } = channel();
  expect(flow.push('a'.repeat(PACKET_CHARS * 9))).toBe(true);
  flow.flush();
  expect(send).toHaveBeenCalledTimes(8);
  expect(pause).toHaveBeenCalledTimes(1);
  flow.ack(99);
  expect(send).toHaveBeenCalledTimes(8);
  flow.ack(1);
  flow.ack(1);
  expect(send).toHaveBeenCalledTimes(9);
  expect(resume).not.toHaveBeenCalled();
  for (let i = 2; i <= 9; i++) flow.ack(i);
  expect(resume).toHaveBeenCalledTimes(1);
  expect(flow.drained).toBe(true);
});

it('[RNF-PERF-005] agrupa fragmentos cortos y no deshace el agrupamiento al recibir el ACK', () => {
  const { flow, send } = channel();
  flow.push('1');
  flow.push('2');
  flow.flush();
  flow.push('3');
  flow.ack(1);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith({ type: 'data', seq: 1, data: '12' });
  flow.flush();
  expect(send).toHaveBeenLastCalledWith({ type: 'data', seq: 2, data: '3' });
});

it('[RF-TERMINAL-016] limita el tamaño y evita dividir pares UTF-16 entre paquetes', () => {
  const { flow, send } = channel();
  expect(flow.push('x'.repeat(33 * PACKET_CHARS))).toBe(false);
  const prefix = 'y'.repeat(PACKET_CHARS - 1);
  flow.push(prefix + '🧊');
  flow.flush();
  expect(send).toHaveBeenNthCalledWith(1, { type: 'data', seq: 1, data: prefix });
  expect(send).toHaveBeenNthCalledWith(2, { type: 'data', seq: 2, data: '🧊' });
});
