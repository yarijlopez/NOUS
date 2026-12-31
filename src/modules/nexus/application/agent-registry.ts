// Registro de agentes (RF-NEXUS-001, RF-NEXUS-018; AD-26). Nexus declara el puerto AgentStore; lo implementa un
// puente sobre Memory en la raíz de composición. En M0 solo hay agentes simulados, con la identidad visual de cada
// proveedor (RF-UX-003) y marcados siempre como simulación (RN-021). Se admite cualquier número de agentes (RN-007).

export interface StoredAgent {
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly provider: string;
  readonly adapterKind: string;
  readonly adapterVersion: string | null;
  readonly identityColor: string;
  readonly identityIcon: string;
  readonly identityLabel: string;
  readonly specialization: string | null;
  readonly enabled: boolean;
  readonly simulated: boolean;
}

export interface AgentStore {
  list(): Promise<StoredAgent[]>;
  upsertBySlug(agent: StoredAgent, at: Date): Promise<StoredAgent>;
}

export interface SimulatedAgentSeed {
  readonly slug: string;
  readonly displayName: string;
  readonly identityColor: string;
  readonly identityIcon: string;
  readonly identityLabel: string;
  readonly specialization: string;
}

/** Los tres participantes simulados de la demostración del prototipo. */
export const SIMULATED_AGENTS: readonly SimulatedAgentSeed[] = [
  {
    slug: 'codex',
    displayName: 'Codex (simulado)',
    identityColor: 'agent.codex',
    identityIcon: 'hexagono',
    identityLabel: 'Codex',
    specialization: 'Implementación',
  },
  {
    slug: 'claude-code',
    displayName: 'Claude Code (simulado)',
    identityColor: 'agent.claude',
    identityIcon: 'circulo',
    identityLabel: 'Claude Code',
    specialization: 'Análisis y revisión',
  },
  {
    slug: 'metis',
    displayName: 'METIS (simulado)',
    identityColor: 'agent.metis',
    identityIcon: 'rombo',
    identityLabel: 'METIS',
    specialization: 'Investigación',
  },
];

export class AgentRegistry {
  readonly #store: AgentStore;
  readonly #newId: () => string;
  readonly #now: () => number;

  constructor(store: AgentStore, newId: () => string, now: () => number) {
    this.#store = store;
    this.#newId = newId;
    this.#now = now;
  }

  /** Asegura los agentes simulados. Idempotente: actualiza por `slug`, nunca duplica ni elimina. */
  async seedSimulated(seeds: readonly SimulatedAgentSeed[] = SIMULATED_AGENTS): Promise<StoredAgent[]> {
    const existing = new Map((await this.#store.list()).map((a) => [a.slug, a]));
    const at = new Date(this.#now());
    const out: StoredAgent[] = [];
    for (const s of seeds) {
      const current = existing.get(s.slug);
      if (current && !current.simulated) continue; // Nunca se convierte un agente real en simulado.
      out.push(
        await this.#store.upsertBySlug(
          {
            id: current?.id ?? this.#newId(),
            slug: s.slug,
            displayName: s.displayName,
            provider: 'simulado',
            adapterKind: 'simulated',
            adapterVersion: null,
            identityColor: s.identityColor,
            identityIcon: s.identityIcon,
            identityLabel: s.identityLabel,
            specialization: s.specialization,
            enabled: current?.enabled ?? true,
            simulated: true,
          },
          at,
        ),
      );
    }
    return out;
  }

  list(): Promise<StoredAgent[]> {
    return this.#store.list();
  }
}
