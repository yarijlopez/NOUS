import { defineConfig } from '@playwright/test';

// Benchmarks con Electron (BM-04). No forman parte de la suite E2E; se ejecutan con «npm run bench».
export default defineConfig({
  testDir: 'tests/bench',
  testMatch: '*.spec.ts',
  outputDir: 'out/test-results-bench',
  timeout: 240_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
});
