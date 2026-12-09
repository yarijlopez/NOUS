import { defineConfig } from '@playwright/test';

// E2E con _electron sobre la compilación de `out/` (npm run build), en el entorno `test`.
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'out/test-results',
  timeout: 60_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
});
