import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': import.meta.dirname, 'server-only': `${import.meta.dirname}/testes/vazio.ts` } },
  test: { environment: 'node', env: loadEnv('', import.meta.dirname, ''), testTimeout: 30_000, hookTimeout: 60_000 },
});
