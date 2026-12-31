// Validación del remitente de cada mensaje IPC (ARCHITECTURE §12.2, gateway, regla 2).

export interface SenderFacts {
  readonly webContentsId: number;
  readonly frameUrl: string | null;
  readonly isMainFrame: boolean;
  /** Identificador estable del marco remitente (WebFrameMain.frameToken); vincula las confirmaciones. */
  readonly frameToken?: string;
}

export interface TrustedSenders {
  readonly windowIds: ReadonlySet<number>;
  readonly origins: readonly string[];
}

export function originOf(url: string): string | null {
  try {
    const u = new URL(url);
    return u.host ? `${u.protocol}//${u.host}` : null;
  } catch {
    return null;
  }
}

export function isTrustedSender(facts: SenderFacts, trusted: TrustedSenders): boolean {
  if (!trusted.windowIds.has(facts.webContentsId)) return false;
  if (!facts.isMainFrame || facts.frameUrl === null) return false;
  const origin = originOf(facts.frameUrl);
  return origin !== null && trusted.origins.includes(origin);
}
