import { useState } from 'react';
import type { AdvisorProvider, AdvisorStatus } from '../../../shared/contracts/ipc/consultations';
import { Panel, Pill } from '../components/ui';

export function ProviderStatus({ projectId }: { projectId: string }) {
  const [profiles, display] = useState<AdvisorStatus[]>([]);
  const [checking, check] = useState(false);
  const [problem, report] = useState('');
  async function refresh() {
    check(true);
    report('');
    try {
      const providers: AdvisorProvider[] = ['codex', 'claude-code'];
      const result = await Promise.all(providers.map((p) => window.nous.consult.status(projectId, p)));
      const states: AdvisorStatus[] = [];
      for (const s of result) {
        if (s.ok) states.push(s.value);
        else report(s.error.message);
      }
      display(states);
    } catch {
      report('No se pudo comprobar la conexión de los agentes.');
    } finally {
      check(false);
    }
  }
  return (
    <Panel
      title="Perfiles de IA del proyecto"
      actions={
        <button
          className="min-h-8 rounded-control border border-line px-3 text-sm text-accent-ink"
          disabled={checking}
          onClick={() => void refresh()}
        >
          {checking ? 'Comprobando…' : 'Comprobar conexión'}
        </button>
      }
    >
      <p className="text-md text-muted">
        La comprobación no envía consultas. Cada proveedor necesita iniciar sesión en su perfil aislado y
        superar las pruebas de aislamiento.
      </p>
      {problem && (
        <p role="alert" className="mt-3 text-danger">
          {problem}
        </p>
      )}
      {profiles.map((profile) => (
        <section key={profile.provider} className="mt-4 border-t border-line pt-3">
          <h3 className="flex items-center gap-3 font-semibold">
            {profile.provider === 'codex' ? 'Codex' : 'Claude Code'} {profile.version}
            <Pill variant={profile.available ? 'good' : 'waiting'}>
              {profile.available ? 'Disponible' : 'Sin habilitar'}
            </Pill>
          </h3>
          <p className="my-2 text-md text-muted">{profile.detail}</p>
          {profile.loginCommand && (
            <details>
              <summary className="cursor-pointer text-accent-ink">Cómo iniciar sesión con PowerShell</summary>
              <p className="mt-3 text-md">
                Ejecuta la instrucción en una sesión nueva de PowerShell. Ciérrala al terminar y vuelve a
                comprobar la conexión.
              </p>
              <pre className="mt-2 select-text rounded-lg bg-bg p-3 font-mono text-sm break-all whitespace-pre-wrap">
                {profile.loginCommand}
              </pre>
            </details>
          )}
        </section>
      ))}
    </Panel>
  );
}
