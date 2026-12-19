import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The build lands in dist/public, next to the compiled server, which serves it (AD-57).
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  build: { outDir: '../dist/public', emptyOutDir: true },
  // The core's render worker is a module worker (it imports the core's glue and its .wasm, carte-allure).
  worker: { format: 'es' },
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
