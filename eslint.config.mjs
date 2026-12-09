// Lint y reglas de importación por capa y proceso (ARCHITECTURE §11.2 y §11.4).
// tools/arch/check-arch.mjs completa estas reglas con la matriz entre módulos y la detección de ciclos.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const nodeGlobals = {
  process: 'readonly',
  console: 'readonly',
  URL: 'readonly',
  Buffer: 'readonly',
  __dirname: 'readonly',
  require: 'readonly',
  module: 'writable',
};

const restrict = (groups, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: groups, message }] }],
});

const NODE = ['node:*'];

export default defineConfig(
  { ignores: ['out/**', 'dist/**', 'node_modules/**', 'docs/**', '.agents/**', '.claude/**', '.codex/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  { files: ['**/*.mjs', '**/*.cjs'], languageOptions: { globals: nodeGlobals } },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['src/shared/kernel/**'],
    rules: restrict(
      [
        ...NODE,
        'electron',
        'react',
        'zod',
        'pg',
        'drizzle-orm',
        '**/contracts/**',
        '**/modules/**',
        '**/app/**',
      ],
      'shared/kernel solo usa la biblioteca estándar de TypeScript (ARCHITECTURE §11.2).',
    ),
  },
  {
    files: ['src/shared/contracts/**'],
    rules: restrict(
      [...NODE, 'electron', 'react', 'pg', 'drizzle-orm', '**/modules/**', '**/app/**'],
      'shared/contracts solo importa shared/kernel y Zod (ARCHITECTURE §11.2).',
    ),
  },
  {
    files: ['src/modules/*/domain/**', 'src/modules/*/application/**'],
    rules: restrict(
      [...NODE, 'electron', 'react', 'react-dom', 'pg', 'drizzle-orm', '**/infrastructure/**', '**/app/**'],
      'Dominio y aplicación no dependen de Node, Electron, pg, Drizzle, React ni de infraestructura (RNF-MOD-001).',
    ),
  },
  {
    files: ['src/app/preload/**'],
    rules: restrict(
      [...NODE, 'react', 'zod', 'pg', '**/modules/**', '**/renderer/**', '**/main/**'],
      'El preload solo usa electron (contextBridge, ipcRenderer) y shared/contracts/ipc (ARCHITECTURE §11.2).',
    ),
  },
  {
    files: ['src/app/renderer/**'],
    rules: restrict(
      [...NODE, 'electron', 'pg', 'drizzle-orm', '**/modules/**', '**/main/**', '**/preload/**'],
      'El renderer solo habla con main por window.nous (ARCHITECTURE §11.2).',
    ),
  },
  {
    files: ['src/app/main/**'],
    rules: restrict(['**/renderer/**', '**/preload/**'], 'main no importa el renderer ni el preload.'),
  },
);
