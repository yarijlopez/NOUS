// Datos sintéticos. El único efecto de revisar es escribir la respuesta elegida en un output de prueba.
import { createRoot } from 'react-dom/client';
import { SimulationTag } from '../../src/app/renderer/components/ui';
import { t } from '../../src/app/renderer/i18n/es';
import { Comparison } from '../../src/app/renderer/terminal/Comparison';
import { Nucleo } from '../../src/app/renderer/terminal/Inicio';
import type { Answer } from '../../src/app/renderer/terminal/replies';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '../../src/app/renderer/styles/app.css';
import '../../src/app/renderer/terminal/terminal.css';
import '../../src/app/renderer/terminal/asistente.css';
import '../../src/app/renderer/terminal/sesion.css';
import '../../src/app/renderer/views/new-task.css';

const steps: Answer[] = [
  {
    provider: 'codex',
    phase: 'independiente',
    text: 'Usaría un valor por defecto al mostrar el título.\n\n--- a/title.ts\n+++ b/title.ts\n@@ -1 +1 @@\n-return name;\n+return name.trim() || "Sin título";',
    estimatedTokens: 190,
    durationMs: 810,
    usage: {
      measurement: 'medido',
      inputTokens: 124,
      outputTokens: 82,
      breakdown: { cacheReadTokens: 51, cacheWriteTokens: 0, reasoningTokens: 12 },
    },
  },
  {
    provider: 'claude-code',
    phase: 'independiente',
    text: 'Separaría la limpieza del texto para reutilizarla.\n\n--- a/title.ts\n+++ b/title.ts\n@@ -1 +1,2 @@\n-return name;\n+const title = name.trim();\n+return title || "Sin título";',
    estimatedTokens: 220,
    durationMs: 952,
    usage: { measurement: 'no_disponible', inputTokens: null, outputTokens: null },
  },
];

const target = document.createElement('output');
target.hidden = true;
document.body.append(target);
const root = document.getElementById('root');
if (!root) throw Error('No se encontró la raíz de la prueba.');
createRoot(root).render(
  <dialog open className="new-task">
    <section className="asistente">
      <div className="ai-top">
        <Nucleo />
        <h2>{t('comparar.titulo')}</h2>
        <SimulationTag />
      </div>
      <div className="ai-body">
        <div className="revision">
          <div className="historia">
            <strong>Tu consulta</strong>
            <p className="preview-question">
              ¿Cómo evito un título vacío cuando el nombre solo contiene espacios?
            </p>
          </div>
          <Comparison
            steps={steps}
            reviewPatch={(text) => {
              target.textContent = text;
            }}
          />
        </div>
      </div>
    </section>
  </dialog>,
);
