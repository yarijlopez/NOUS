// Resultado de la detección Git de solo lectura (RF-PROJ-003).
export type GitTreeState = 'limpio' | 'modificado' | 'conflictos';

export interface GitRemote {
  readonly name: string;
  /** Host o ruta local, sin usuario ni credenciales. */
  readonly location: string;
}

export type GitInfo =
  | { readonly kind: 'sin_repositorio' }
  | { readonly kind: 'no_disponible'; readonly reason: 'git_no_instalado' | 'error' | 'tiempo_agotado' }
  | {
      readonly kind: 'repositorio';
      readonly root: string;
      readonly branch: string | null;
      readonly head: string | null;
      readonly remotes: readonly GitRemote[];
      readonly tree: GitTreeState;
      readonly changedFiles: number;
      readonly worktrees: number;
    };
