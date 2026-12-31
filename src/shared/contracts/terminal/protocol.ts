// Protocolo v1. El puerto de datos es la capacidad de UNA sesión. Nunca transporta rutas,
// decisiones de apertura ni identificadores que permitan apuntar a otra pestaña (CT-T-01).
import { z } from 'zod';

export const shellIdSchema = z.enum(['pwsh', 'powershell', 'cmd', 'git-bash']);
export type ShellId = z.infer<typeof shellIdSchema>;
export const shellInfoSchema = z.strictObject({
  id: shellIdSchema,
  label: z.string().min(1).max(50),
  available: z.boolean(),
});
export type ShellInfo = z.infer<typeof shellInfoSchema>;

export const terminalSize = {
  cols: z.int().min(2).max(500),
  rows: z.int().min(1).max(250),
};
export const PACKET_CHARS = 16384;
const packet = z.string().min(1).max(PACKET_CHARS);
const seq = z.int().positive();

export const terminalInputSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('input'), data: packet }),
  z.strictObject({ type: z.literal('resize'), ...terminalSize }),
  z.strictObject({ type: z.literal('ack'), seq }),
  z.strictObject({ type: z.literal('close') }),
]);
export type TerminalInput = z.infer<typeof terminalInputSchema>;

export const terminalOutputSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('data'), data: packet, seq }),
  z.strictObject({ type: z.literal('exit'), code: z.int() }),
  z.strictObject({ type: z.literal('disconnected') }),
  z.strictObject({ type: z.literal('error'), message: z.string().min(1).max(180) }),
]);
export type TerminalOutput = z.infer<typeof terminalOutputSchema>;

// Canal privado main → utilityProcess. La raíz canónica se determina en main.
export const ptyOpenSchema = z.strictObject({
  shell: shellIdSchema,
  cwd: z.string().min(3).max(32000),
  ...terminalSize,
});
export type PtyOpen = z.infer<typeof ptyOpenSchema>;
export const ptyControlSchema = z.discriminatedUnion('type', [
  z.strictObject({ v: z.literal(1), type: z.literal('open'), request: ptyOpenSchema }),
  z.strictObject({ v: z.literal(1), type: z.literal('close') }),
]);
export const ptyResponseSchema = z.discriminatedUnion('type', [
  z.strictObject({ v: z.literal(1), type: z.literal('ready'), pid: z.int().positive() }),
  z.strictObject({
    v: z.literal(1),
    type: z.literal('failed'),
    reason: z.enum(['cwd', 'shell', 'job', 'pty']),
  }),
]);
