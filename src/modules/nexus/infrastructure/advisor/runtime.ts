import type {
  AdvisorCheck,
  AdvisorFrame,
  AdvisorReply,
  AdvisorResult,
  AdvisorStatus,
} from '../../../../shared/contracts/advisor/v1';
import { AdvisorResultSchema } from '../../../../shared/contracts/advisor/v1';
import { SecretDetector } from '../../../sentinel/public';
import { makeProfile, type Profile } from './profile';
import { capture, withCli, cancelled, Failure, requirePolicy } from './transport';
import { codexArgs, CodexProtocol, InactiveWorkspace, isolateSkills } from './codex';
import { askClaude, checkClaude, claudeArgs, claudeAuth, claudeAuthenticated, claudeQuota } from './claude';
import { usageBlock } from './included-usage';
import { revision, verifyEvidence, type EvidenceState } from './evidence';
import { openLogin } from './login';

type Invocation = Exclude<AdvisorFrame, { type: 'cancel' }>;
export interface AdvisorServices {
  profile: (request: Invocation) => Promise<Profile>;
  capture: typeof capture;
  withCli: typeof withCli;
  evidence: typeof verifyEvidence;
  login: typeof openLogin;
}
const standard: AdvisorServices = {
  profile: makeProfile,
  capture,
  withCli,
  evidence: verifyEvidence,
  login: openLogin,
};
const evidenceInfo: Record<EvidenceState, string> = {
  verified: '',
  missing:
    'Falta el acta de esta versión con los 14 controles de aislamiento y las pruebas de configuración, consultas y cancelación.',
  unsigned: 'Se encontró un acta sin aprobación local. Se requiere una revisión independiente.',
  invalid: 'El acta o su aprobación no corresponde a esta versión del proveedor y del adaptador.',
  case: 'Falta un informe de la validación o cambió después de la revisión.',
  binary: 'No se pudo confirmar que el ejecutable coincida con el de las pruebas.',
};
const missing = 'Abre el acceso oficial y completa el inicio de sesión en tu navegador.';
// Cortex termina la instrucción con un bloque JSON. Comprobamos también sus
// valores sin escapes para conservar saltos de línea tras un marcador ya filtrado.
export function sensitivePrompt(text: string, filter: SecretDetector) {
  const offset = text.lastIndexOf('\n') + 1;
  const json = text.slice(offset);
  const sensitive = (s: string) => filter.redact(s).findings.length > 0;
  if (!json.startsWith('{')) return sensitive(text);
  try {
    const data: unknown = JSON.parse(json);
    const pending = [data];
    while (pending.length) {
      const item = pending.pop();
      if (typeof item === 'string' && sensitive(item)) return true;
      if (item && typeof item === 'object')
        for (const [key, value] of Object.entries(item)) {
          if (sensitive(key) || /^(?:password|passwd|token|secret|authorization|api[_-]?key)$/i.test(key))
            return true;
          pending.push(value);
        }
    }
    return sensitive(text.slice(0, offset));
  } catch {
    return sensitive(text);
  }
}

export async function runAdvisor(
  request: Invocation,
  signal: AbortSignal,
  services: AdvisorServices = standard,
): Promise<AdvisorResult> {
  const { provider } = request.data;
  const status: AdvisorStatus = {
    provider,
    installed: true,
    version: null,
    authentication: 'desconocida',
    available: false,
    detail: 'Sin verificar.',
    isolation: 'desconocido',
  };
  const filter = new SecretDetector();
  try {
    cancelled(signal);
    if (request.type === 'login') {
      // main reserva el perfil y ejecuta ambos diagnósticos en otros dos hosts protegidos.
      await services.login(await services.profile(request), signal);
      cancelled(signal);
      return { v: 1, type: 'login', data: status };
    }
    const profile = await services.profile(request);
    const codex = provider === 'codex';
    const versionText = await services.capture(profile, ['--version'], signal);
    const version = (codex ? /^codex-cli (\d+\.\d+\.\d+)$/ : /^(\d+\.\d+\.\d+) \(Claude Code\)$/).exec(
      versionText,
    )?.[1];
    requirePolicy(version);
    status.version = version;
    let currentCheck: AdvisorCheck | undefined;
    const evidence = await services.evidence(profile, version, (id) => {
      currentCheck = id;
    });
    status.audit = {
      revision,
      result: evidence,
      ...(evidence === 'case' && currentCheck ? { failed: currentCheck } : {}),
    };
    const allowed = evidence === 'verified';
    const pending =
      evidenceInfo[evidence] +
      (!codex && evidence === 'missing'
        ? ' También falta confirmar la modalidad de uso de Claude Code y validar cómo se solicitan los permisos.'
        : '');
    status.isolation = allowed ? 'verificado' : 'pendiente';
    cancelled(signal);
    if (request.type === 'ask' && !allowed) throw new Failure('E-CONFIG', pending);
    const auth = codex
      ? false
      : claudeAuthenticated(await services.capture(profile, claudeAuth, signal), profile.config);
    let args = claudeArgs;
    if (codex) {
      const skills = await services.withCli(profile, codexArgs, signal, async (pipe) => {
        const initial = await CodexProtocol.connect(pipe, profile);
        return initial.activeSkills(profile.cwd);
      });
      args = isolateSkills(skills);
    }
    const result = await services.withCli(profile, args, signal, async (pipe): Promise<AdvisorResult> => {
      const protocol = codex ? await CodexProtocol.connect(pipe, profile) : null;
      if (protocol) requirePolicy((await protocol.activeSkills(profile.cwd)).length === 0);
      else await checkClaude(pipe, version);
      const connected = protocol?.authenticated ?? auth;
      status.authentication = connected ? 'correcta' : 'requerida';
      // Consultar el mismo proceso y perfil que recibirá el turno, nunca la
      // lectura del renderer ni la sesión del cliente de desarrollo.
      const quota = connected ? await (protocol ? protocol.readQuota() : claudeQuota(pipe)) : undefined;
      if (quota) status.quota = quota;
      const budget = usageBlock(quota, Date.now(), provider);
      status.available = allowed && connected && !budget;
      const method = codex ? 'ChatGPT' : 'Claude Code';
      status.detail =
        (connected ? 'Sesión oficial de ' + method + ' verificada.' : missing) +
        (allowed ? '' : ' ' + pending) +
        (connected && budget ? ' ' + budget.message : '');
      if (request.type === 'status') return { v: 1, type: 'status', data: status };
      if (!connected) throw new Failure('E-AUTH');
      cancelled(signal);
      if (budget) throw budget;
      const text = request.data.prompt;
      // El texto confirmado debe coincidir con el enviado. No se altera en silencio una vista previa.
      if (sensitivePrompt(text, filter))
        throw new Failure('E-VALIDATION', 'Revisa la vista previa y retira la información sensible.');
      // La autenticación y la lectura de cuota pueden tardar. Una revocación
      // durante ese intervalo debe impedir que el texto salga del proceso.
      const revalidate = async () => {
        cancelled(signal);
        const latest = await services.evidence(profile, version);
        if (latest !== 'verified') throw new Failure('E-CONFIG', evidenceInfo[latest]);
        await profile.beforeSpawn?.(profile);
        cancelled(signal);
        const finalBudget = usageBlock(quota, Date.now(), provider);
        if (finalBudget) throw finalBudget;
      };
      await revalidate();
      const reply: AdvisorReply = protocol
        ? await protocol.ask(profile, text, revalidate)
        : await askClaude(pipe, text);
      if (reply.ok) reply.text = filter.redact(reply.text).text;
      return { v: 1, type: 'ask', data: reply };
    });
    cancelled(signal);
    return AdvisorResultSchema.parse(result);
  } catch (error) {
    const problem = error instanceof Failure ? error : new Failure('E-PROVIDER');
    // Un acta válida no compensa un fallo posterior de configuración efectiva.
    if (status.isolation === 'verificado' && problem.code === 'E-CONFIG') {
      status.isolation = 'desconocido';
      delete status.audit;
    }
    if (request.type === 'ask')
      return { v: 1, type: 'ask', data: { ok: false, code: problem.code, message: problem.message } };
    return {
      v: 1,
      type: request.type,
      data: {
        ...status,
        available: false,
        detail: problem.message,
        authentication: problem instanceof InactiveWorkspace ? 'requerida' : 'desconocida',
      },
    };
  }
}
