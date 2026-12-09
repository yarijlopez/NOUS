// Esquemas Zod de los canales IPC v1. Los valida main en cada mensaje (RF-SENTINEL-003).
import { z } from 'zod';
import type { SystemInfo } from './channels';

export const SystemGetInfoInput = z.object({}).strict();

export const SystemInfoSchema = z
  .object({
    appName: z.literal('NOUS'),
    appVersion: z.string().min(1).max(40),
    contractVersion: z.number().int().positive(),
    environment: z.enum(['app', 'dev', 'test']),
    packaged: z.boolean(),
    platform: z.string().min(1).max(20),
    versions: z.object({ electron: z.string(), chrome: z.string(), node: z.string() }).strict(),
  })
  .strict() satisfies z.ZodType<SystemInfo>;
