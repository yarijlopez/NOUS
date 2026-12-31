// API pública de Nexus. Core usa el contrato neutral; nunca importa un adaptador concreto (RF-NEXUS-002).
export {
  AgentRegistry,
  SIMULATED_AGENTS,
  type AgentStore,
  type SimulatedAgentSeed,
  type StoredAgent,
} from './application/agent-registry';
export {
  AgentHostClient,
  type HostChannel,
  type HostClientOptions,
  type HostState,
} from './infrastructure/host/host-client';
// El adaptador simulado y el runtime del host solo los importa src/app/hosts/agent-host (regla de arch:check).
export { DEMO_PHASE_MS } from './infrastructure/simulated/simulated-adapter';
export { runAdvisor, sensitivePrompt } from './infrastructure/advisor/runtime';
export { locateAdvisor, loginInstruction } from './infrastructure/advisor/profile';
