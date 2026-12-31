import { defineConfig } from 'vitest/config';

// Pruebas de integración contra PostgreSQL 17 en `nous_test` (ARCHITECTURE §24). Cada archivo crea su propio esquema
// t_<id> tras EnvironmentGuard y lo elimina al terminar. Sin `nous_test` aprovisionada se omiten con motivo.
export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/integration/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
    restoreMocks: true,
  },
});
