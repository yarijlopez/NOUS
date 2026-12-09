// Herramienta de build elegida en PoC-01 (AD-23, DP-29): electron-vite compila main, preload y renderer.
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

export default defineConfig({
  main: {
    build: {
      rollupOptions: { input: { index: resolve(__dirname, 'src/app/main/index.ts') } },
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
      rollupOptions: { input: resolve(__dirname, 'src/app/renderer/index.html') },
    },
    plugins: [react(), tailwindcss()],
  },
});
