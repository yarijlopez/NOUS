import { createContext } from 'react';
import type { Draft } from '../../../shared/contracts/ipc/consultations';
export const TaskContext = createContext<(() => void) | null>(null);
// Solo opciones editables. Este canal local no transporta contenido ni autorizaciones.
export type TaskPreset = Pick<Draft, 'projectId' | 'mode' | 'provider' | 'budgetTokens'>;
export const RecoveryTaskContext = createContext<((preset: TaskPreset) => void) | null>(null);
