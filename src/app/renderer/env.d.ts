import type { NousApi } from '../../shared/contracts/ipc/channels';

declare global {
  interface Window {
    readonly nous: NousApi;
  }
}

export {};
