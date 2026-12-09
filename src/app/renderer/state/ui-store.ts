// Store pequeño de interfaz con useSyncExternalStore (ARCHITECTURE §23.2). Sin datos de ejecución.
import { useSyncExternalStore } from 'react';

export const VIEW_IDS = ['control', 'projects', 'agents', 'flows', 'skills', 'history', 'settings'] as const;
export type ViewId = (typeof VIEW_IDS)[number];
export type ThemePreference = 'system' | 'light' | 'dark';
export type MotionPreference = 'system' | 'reduced';

export interface UiState {
  readonly view: ViewId;
  readonly theme: ThemePreference;
  readonly motion: MotionPreference;
}

// Persistencia entre sesiones pendiente (RF-STUDIO-012): requiere el canal de preferencias de M0.
let state: UiState = { view: 'control', theme: 'system', motion: 'system' };
const listeners = new Set<() => void>();

export const uiStore = {
  get: (): UiState => state,
  set(patch: Partial<UiState>): void {
    state = { ...state, ...patch };
    for (const l of listeners) l();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useUi<T>(selector: (s: UiState) => T): T {
  return useSyncExternalStore(uiStore.subscribe, () => selector(uiStore.get()));
}
