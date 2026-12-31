// API pública de Core.
export {
  runConsultation,
  type ConsultationDeps,
  type ConsultationResult,
  type ConsultationStep,
  type ConsultationUsage,
} from './application/advisor-consultation';
export {
  planConsultation,
  type ConsultationPhase,
  type ConsultationProvider,
  type ConsultationRequest,
} from './application/advisor-plan';
export {
  ACTIVE_STATES,
  allowedEvents,
  isActive,
  isRunState,
  isTerminal,
  RUN_STATES,
  TERMINAL_STATES,
  transition,
  type DecisionCause,
  type EffectSpec,
  type RunEvent,
  type RunEventType,
  type RunState,
  type TransitionResult,
} from './domain/run-state-machine';
export {
  MODE_TEMPLATES,
  MODES,
  ModeTemplateRegistry,
  PRIMITIVES,
  validateParticipants,
  validateTemplate,
  type AgentCandidate,
  type Mode,
  type ModeTemplate,
  type ParticipantProblem,
  type ParticipantSelection,
  type Primitive,
} from './domain/modes';
export { readGitSnapshot } from './infrastructure/git-snapshot';
export { applySelectedChanges } from './domain/selected-changes';
export type { GitInfo, GitRemote, GitTreeState } from './domain/git';
export {
  normalizeProjectName,
  PROJECT_NAME_MAX,
  ProjectRegistry,
  toProjectView,
  type ProjectRegistryDeps,
  type ProjectView,
  type RegisterOutcome,
} from './application/project-registry';
export {
  RunService,
  type AppliedTransition,
  type NewRunRequest,
  type RunServiceDeps,
  type RunStateChanged,
  type TransitionActor,
} from './application/run-service';
export {
  SimulationOrchestrator,
  type RunActivity,
  type RunPhase,
  type SimParticipant,
  type SimulationDeps,
  type SimulationPace,
  type StartSimulation,
} from './application/simulation-orchestrator';
export {
  createGitRunner,
  GitService,
  parseStatus,
  remoteLocation,
  type GitRunner,
} from './infrastructure/git-service';
