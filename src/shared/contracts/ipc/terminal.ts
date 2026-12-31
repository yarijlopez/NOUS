import type { Result } from '../../kernel/result';
import type { ShellId, ShellInfo, TerminalInput, TerminalOutput } from '../terminal/protocol';
export type { ShellId, ShellInfo, TerminalInput, TerminalOutput };
export const PTY_PORT_CHANNEL = 'nous:terminal:v1';

export interface TerminalCatalog {
  shells: ShellInfo[];
  skills: string[];
}
export interface TerminalApi {
  catalog(projectId: string): Promise<Result<TerminalCatalog>>;
  open(request: {
    projectId: string;
    shell: ShellId;
    cols: number;
    rows: number;
  }): Promise<Result<{ id: string }>>;
  close(id: string): Promise<Result<boolean>>;
  subscribe(id: string, callback: (packet: TerminalOutput) => void): () => void;
  write(id: string, input: TerminalInput): void;
}
