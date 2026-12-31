// Los seis modos con el orden e iconos del prototipo y la entrega de su versión real (DESIGN_SYSTEM §6.2;
// ARCHITECTURE §14). En M0 todos pueden ejecutarse como demostración con agentes simulados (RN-021).
import type { ModeId } from '../../../shared/contracts/ipc/channels';
import type { IconName } from '../components/Icon';
import { t } from '../i18n/es';

export interface ModeInfo {
  readonly id: ModeId;
  readonly name: string;
  readonly icon: IconName;
  readonly description: string;
  /** Plantilla de pasos del modo (Flujos de trabajo). */
  readonly steps: string;
  readonly delivery: 'M1' | 'M2' | 'M3';
}

const mode = (id: ModeId, icon: IconName, delivery: ModeInfo['delivery']): ModeInfo => ({
  id,
  name: t(`modo.${id}.nombre`),
  icon,
  description: t(`modo.${id}.descripcion`),
  steps: t(`modo.${id}.pasos`),
  delivery,
});

export const MODES: readonly ModeInfo[] = [
  mode('automatico', 'zap', 'M3'),
  mode('manual', 'terminal', 'M1'),
  mode('comparar', 'compare', 'M2'),
  mode('fusion', 'merge', 'M2'),
  mode('revision_cruzada', 'review', 'M3'),
  mode('consejo', 'users', 'M3'),
];
