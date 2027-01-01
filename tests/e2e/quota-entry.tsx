// Datos sintéticos. El perfil de prueba no tiene acceso a servicios ni al IPC de la aplicación.
import { createRoot } from 'react-dom/client';
import { SimulationTag } from '../../src/app/renderer/components/ui';
import { ProviderStatus } from '../../src/app/renderer/views/ProviderStatus';
import { ProviderQuota } from '../../src/app/renderer/views/ProviderQuota';
import type { AdvisorProvider, AdvisorStatus } from '../../src/shared/contracts/ipc/consultations';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '../../src/app/renderer/styles/app.css';

const startedAt = Date.now();
const hour = 3_600_000;
function profile(provider: AdvisorProvider): AdvisorStatus {
  const codex = provider === 'codex';
  const checkedAt = Date.now();
  const credits = codex && checkedAt - startedAt >= 15 * 60_000;
  return {
    provider,
    installed: true,
    version: codex ? '1.0.0' : '2.0.0',
    authentication: 'correcta',
    isolation: credits ? 'pendiente' : 'verificado',
    audit: credits
      ? { revision: 'advisor-text-7', result: 'case', failed: 'ISO-09' }
      : { revision: 'advisor-text-7', result: 'verified' },
    available: !credits,
    detail: credits
      ? 'Envío en pausa por crédito adicional en el perfil simulado.'
      : 'Conexión verificada en el perfil simulado.',
    quota: {
      checkedAt,
      includedPlan: true,
      limited: false,
      windows: [
        {
          durationMins: 300,
          usedPercent: codex ? 36.5 : 80,
          resetsAt: checkedAt + (codex ? 60_000 : 3 * hour),
        },
        { durationMins: 10080, usedPercent: codex ? 68 : 90, resetsAt: checkedAt + 62 * hour },
      ],
      credits: credits ? 'available' : 'none',
    },
  };
}

Object.defineProperty(window, 'nous', {
  value: {
    consult: {
      status: async (_project: string, provider: AdvisorProvider) => ({ ok: true, value: profile(provider) }),
    },
  },
});
const root = document.getElementById('root');
if (!root) throw Error('Falta la raíz de la prueba');
createRoot(root).render(
  <>
    <main className="grid gap-3 p-6">
      <div className="flex items-center gap-3">
        <h1 className="text-title font-semibold">Agentes</h1>
        <SimulationTag />
      </div>
      <ProviderStatus projectId="prueba" />
    </main>
    <aside className="grid w-64 gap-3 p-2">
      <SimulationTag />
      <ProviderQuota
        compact
        quota={{
          checkedAt: startedAt,
          limited: false,
          credits: 'enabled',
          extraUsedPercent: 91,
          windows: [{ durationMins: 10080, scope: 'opus', usedPercent: 100, resetsAt: startedAt + 60_000 }],
        }}
      />
      <ProviderQuota compact quota={undefined} />
    </aside>
  </>,
);
