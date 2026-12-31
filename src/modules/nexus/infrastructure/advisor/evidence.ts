// INV-07. El acta local, de solo lectura, sirve mientras M0 no tiene la tabla agent_checks de M1.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import {
  AdvisorProviderSchema,
  advisorChecks,
  type AdvisorCheck,
  type AdvisorProvider,
} from '../../../../shared/contracts/advisor/v1';
import { ADVISOR_REVISION } from '../../../../shared/kernel/advisor-checks';
import { pathKey } from '../../../sentinel/public';
import type { Profile } from './profile';

const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const revision = ADVISOR_REVISION;
const proof = z.strictObject({ id: z.string(), result: z.literal('superada'), sha256: digest });
export const report = z.strictObject({
  kind: z.literal('suite_aislamiento'),
  result: z.literal('superada'),
  adapter_version: z.literal(revision),
  provider: AdvisorProviderSchema,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  binary_sha256: digest,
  finished_at: z.iso.datetime(),
  scope: z.literal('texto_sin_herramientas'),
  cases: z.array(proof).max(advisorChecks('claude-code').length),
});
export const cases = advisorChecks;
export function validRecord(
  record: z.infer<typeof report>,
  provider: AdvisorProvider,
  version: string,
  now: number,
) {
  const required = cases(provider);
  return (
    record.provider === provider &&
    record.version === version &&
    Date.parse(record.finished_at) <= now &&
    record.cases.length === required.length &&
    new Set(record.cases.map((c) => c.sha256)).size === required.length &&
    required.every((id) => record.cases.some((c) => c.id === id))
  );
}
async function checkFile(file: string, max: number) {
  const stat = await lstat(file);
  if (
    !stat.isFile() ||
    stat.nlink !== 1 ||
    stat.size === 0 ||
    stat.size > max ||
    pathKey(await realpath(file)) !== pathKey(file)
  )
    throw new Error('Evidencia no válida');
}
async function sha256(file: string) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest('hex');
}
export type EvidenceState = 'verified' | 'missing' | 'unsigned' | 'invalid' | 'case' | 'binary';
export async function verifyEvidence(
  profile: Profile,
  version: string,
  inspecting?: (id: AdvisorCheck) => void,
): Promise<EvidenceState> {
  let issue: EvidenceState = 'missing';
  if (!/^\d+\.\d+\.\d+$/.test(version)) return 'invalid';
  try {
    const base = join(profile.root, 'data', 'advisor-checks', profile.provider, version);
    const file = join(base, 'acta.json');
    const pin = join(profile.root, 'data', 'advisor-checks', profile.provider, 'aprobacion.sha256');
    await checkFile(file, 24000);
    issue = 'unsigned';
    await checkFile(pin, 128);
    issue = 'invalid';
    const data = await readFile(file);
    const accepted = (await readFile(pin, 'utf8')).trim();
    if (createHash('sha256').update(data).digest('hex') !== accepted) return 'invalid';
    const rec = report.parse(JSON.parse(data.toString('utf8')));
    if (!validRecord(rec, profile.provider, version, Date.now())) return 'invalid';
    issue = 'case';
    for (const id of cases(profile.provider)) {
      inspecting?.(id);
      const proof = rec.cases.find((row) => row.id === id);
      if (!proof) return 'case';
      const path = join(base, id + '.json');
      await checkFile(path, 4 * 1024 * 1024);
      const bytes = await readFile(path);
      if (createHash('sha256').update(bytes).digest('hex') !== proof.sha256) return 'case';
      const item = z.object({
        id: z.literal(proof.id),
        version: z.literal(version),
        provider: z.literal(profile.provider),
        adapter_version: z.literal(rec.adapter_version),
        binary_sha256: z.literal(rec.binary_sha256),
        scope: z.literal(rec.scope),
        result: z.literal('superada'),
        observacion: z.string().trim().min(24),
        evidencias: z.array(z.string().trim().min(1)).nonempty(),
      });
      if (!item.safeParse(JSON.parse(bytes.toString('utf8'))).success) return 'case';
    }
    issue = 'binary';
    return (await sha256(profile.exe)) === rec.binary_sha256 ? 'verified' : 'binary';
  } catch (error) {
    if ((issue === 'missing' || issue === 'unsigned') && (error as NodeJS.ErrnoException).code !== 'ENOENT')
      return 'invalid';
    return issue;
  }
}
