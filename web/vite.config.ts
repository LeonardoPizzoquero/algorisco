import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  worker: { format: 'es' },
  test: { environment: 'jsdom' },
});
