import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  worker: { format: 'es' },
  build: { rollupOptions: { input: ['bichos/index.html'] } },
  test: { environment: 'jsdom' },
});
