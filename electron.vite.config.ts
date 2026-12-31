// Herramienta de build elegida en PoC-01 (AD-23, DP-29): electron-vite compila main, preload y renderer.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

/** Las fuentes OFL-1.1 se redistribuyen con su licencia (S-09): se copian junto a los recursos del renderer. */
const FONT_PACKAGES = ['inter', 'space-grotesk', 'jetbrains-mono'];
interface AssetEmitter {
  emitFile(file: { type: 'asset'; fileName: string; source: string }): string;
}
const fontLicenses = () => ({
  name: 'nous-licencias-fuentes',
  apply: 'build' as const,
  generateBundle(this: AssetEmitter) {
    for (const name of FONT_PACKAGES) {
      const source = readFileSync(
        resolve(__dirname, 'node_modules/@fontsource-variable', name, 'LICENSE'),
        'utf8',
      );
      this.emitFile({ type: 'asset', fileName: `licencias/${name}-OFL-1.1.txt`, source });
    }
  },
});

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/app/main/index.ts'),
          // Herramienta de credenciales solo para desarrollo (aprovisionamiento, PoC-03, pruebas).
          'credential-tool': resolve(__dirname, 'src/app/main/tools/credential-tool.ts'),
          // Proceso auxiliar de agentes (utilityProcess): solo el adaptador simulado en M0.
          'advisor-host': resolve(__dirname, 'src/app/hosts/advisor-host/index.ts'),
          'pty-host': resolve(__dirname, 'src/app/hosts/pty-host/index.ts'),
          'agent-host': resolve(__dirname, 'src/app/hosts/agent-host/index.ts'),
        },
      },
    },
  },
  preload: {
    build: {
      rollupOptions: { input: { index: resolve(__dirname, 'src/app/preload/index.ts') } },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/app/renderer'),
    build: {
      assetsInlineLimit: 0,
      rollupOptions: { input: resolve(__dirname, 'src/app/renderer/index.html') },
    },
    plugins: [react(), tailwindcss(), fontLicenses()],
  },
});
