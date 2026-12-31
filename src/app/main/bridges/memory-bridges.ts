// Puentes de persistencia (AD-26): adaptan los repositorios de Memory a los puertos que declaran Sentinel y Nexus.
// Viven en la raíz de composición para que ningún módulo dependa de Memory salvo a través de sus propios puertos.
import type { AgentRepository, AuditRepository } from '../../../modules/memory/public';
import type { AgentStore } from '../../../modules/nexus/public';
import type { AuditStore } from '../../../modules/sentinel/public';

export const auditStoreOn = (repo: AuditRepository): AuditStore => ({
  append: (build) => repo.append(build),
  readChain: (after, limit) => repo.readChain(after, limit),
  recent: (limit) => repo.recent(limit),
});

export const agentStoreOn = (repo: AgentRepository): AgentStore => ({
  list: () => repo.list(),
  upsertBySlug: (agent, at) => repo.upsertBySlug(agent, at),
});
