// Los seis modos con el orden e iconos del prototipo y su entrega (DESIGN_SYSTEM §6.2; ARCHITECTURE §14).
import type { IconName } from '../components/Icon';

export interface ModeInfo {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly description: string;
  readonly delivery: 'M1' | 'M2' | 'M3';
}

export const MODES: readonly ModeInfo[] = [
  {
    id: 'automatico',
    name: 'Automático',
    icon: 'zap',
    description: 'Cortex elige el participante y ejecuta.',
    delivery: 'M3',
  },
  {
    id: 'manual',
    name: 'Manual',
    icon: 'terminal',
    description: 'Un agente elegido por ti, con aprobaciones.',
    delivery: 'M1',
  },
  {
    id: 'comparar',
    name: 'Comparar',
    icon: 'compare',
    description: 'Ejecuciones independientes, lado a lado.',
    delivery: 'M2',
  },
  {
    id: 'fusion',
    name: 'Fusión',
    icon: 'merge',
    description: 'Intercambio, rondas acotadas y síntesis.',
    delivery: 'M2',
  },
  {
    id: 'revision',
    name: 'Revisión cruzada',
    icon: 'review',
    description: 'Un autor y un revisor distinto.',
    delivery: 'M3',
  },
  {
    id: 'consejo',
    name: 'Consejo',
    icon: 'users',
    description: 'Roles, rondas y una recomendación registrada.',
    delivery: 'M3',
  },
];
