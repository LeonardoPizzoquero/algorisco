import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  worker: { format: 'es' },
  build: {
    rollupOptions: { input: ['index.html', 'bichos/index.html', 'engenhoca/index.html', 'retrato/index.html'] },
  },
  test: { environment: 'jsdom' },
});
