import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@academia/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)) } },
  server: { port: 5173, host: true, proxy: { '/api': 'http://localhost:3000' } },
  build: { chunkSizeWarningLimit: 1200 },
});
