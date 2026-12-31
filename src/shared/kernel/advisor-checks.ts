// Solo identificadores públicos. Las rutas, huellas y observaciones permanecen en el host.
export const ADVISOR_REVISION = 'advisor-text-6';
const commonChecks = [
  'ISO-01',
  'ISO-02',
  'ISO-03',
  'ISO-04',
  'ISO-05',
  'ISO-06',
  'ISO-07',
  'ISO-08',
  'ISO-09',
  'ISO-10',
  'ISO-11',
  'ISO-12',
  'ISO-13',
  'ISO-14',
  'PoC-04',
  'PoC-05',
  'PoC-06',
] as const;
export const claudeChecks = [...commonChecks, 'DP-02', 'PoC-11'] as const;
export type AdvisorCheck = (typeof claudeChecks)[number];
export function advisorChecks(provider: 'codex' | 'claude-code'): readonly AdvisorCheck[] {
  return provider === 'claude-code' ? claudeChecks : commonChecks;
}
